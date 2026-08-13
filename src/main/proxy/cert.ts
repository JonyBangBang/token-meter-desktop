/**
 * CA 证书管理
 *
 * 生成自签名 CA 证书，用于 HTTPS MITM 代理。
 * 首次启动时自动生成，用户需将 CA 证书安装到系统信任链。
 *
 * 安全加固:
 *   - 私钥使用 Electron safeStorage 加密落盘（系统钥匙串），不可用时回退为 0600 明文
 *   - 私钥文件权限 0600，证书目录 0700
 *   - CA 有效期 2 年，host 证书有效期 1 年
 *   - serial 随机生成，避免可预测
 *   - host 证书声明 serverAuth EKU + digitalSignature/keyEncipherment
 */

import * as forge from 'node-forge'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import { join } from 'path'
import { app, safeStorage } from 'electron'
import { randomBytes } from 'crypto'

// 注意：不能在模块加载时调用 app.getPath（cert 会被 server 间接在 app ready 前 import）
function certsDir(): string {
  return join(app.getPath('userData'), 'certs')
}

// 加密标记前缀：存在此前缀表示私钥经 safeStorage 加密（base64）
const ENC_PREFIX = 'enc:v1:'

export interface CertPair {
  key: string
  cert: string
}

function randomSerial(): string {
  return randomBytes(8).toString('hex')
}

function encryptPrivateKey(keyPem: string): string {
  try {
    if (safeStorage.isEncryptionAvailable()) {
      return ENC_PREFIX + safeStorage.encryptString(keyPem).toString('base64')
    }
  } catch {
    // safeStorage 不可用（如 Linux 无钥匙串），回退为明文（仍 0600）
  }
  return keyPem
}

function decryptPrivateKey(stored: string): string {
  if (stored.startsWith(ENC_PREFIX)) {
    return safeStorage.decryptString(Buffer.from(stored.slice(ENC_PREFIX.length), 'base64'))
  }
  return stored
}

/** 获取或创建 CA 证书（自签名根证书） */
export function getOrCreateCA(): CertPair {
  const dir = certsDir()
  const keyPath = join(dir, 'ca-key.pem')
  const certPath = join(dir, 'ca-cert.pem')

  mkdirSync(dir, { recursive: true, mode: 0o700 })

  if (existsSync(keyPath) && existsSync(certPath)) {
    try {
      return {
        key: decryptPrivateKey(readFileSync(keyPath, 'utf-8')),
        cert: readFileSync(certPath, 'utf-8')
      }
    } catch {
      // 私钥无法解密（如系统钥匙串变化），落到下方重新生成
    }
  }

  // 生成 CA 密钥对
  const keys = forge.pki.rsa.generateKeyPair(2048)
  const cert = forge.pki.createCertificate()
  cert.publicKey = keys.publicKey
  cert.serialNumber = randomSerial()
  cert.validity.notBefore = new Date()
  cert.validity.notAfter = new Date()
  cert.validity.notAfter.setFullYear(cert.validity.notBefore.getFullYear() + 2)

  const attrs = [
    { name: 'commonName', value: 'Token Meter CA' },
    { name: 'organizationName', value: 'Token Meter Desktop' }
  ]
  cert.setSubject(attrs)
  cert.setIssuer(attrs)
  cert.setExtensions([
    { name: 'basicConstraints', cA: true, critical: true },
    { name: 'keyUsage', keyCertSign: true, cRLSign: true, critical: true }
  ])

  // 自签名
  cert.sign(keys.privateKey, forge.md.sha256.create())

  const keyPem = forge.pki.privateKeyToPem(keys.privateKey)
  const certPem = forge.pki.certificateToPem(cert)

  writeFileSync(keyPath, encryptPrivateKey(keyPem), { mode: 0o600 })
  writeFileSync(certPath, certPem, { mode: 0o644 })

  return { key: keyPem, cert: certPem }
}

/** 获取 CA 证书文件路径（用于引导用户安装） */
export function getCACertPath(): string {
  return join(certsDir(), 'ca-cert.pem')
}

/** 为指定主机名生成伪造证书（由 CA 签名） */
export function createHostCert(hostname: string, ca: CertPair): CertPair {
  const caKey = forge.pki.privateKeyFromPem(ca.key)
  const caCert = forge.pki.certificateFromPem(ca.cert)

  const keys = forge.pki.rsa.generateKeyPair(2048)
  const cert = forge.pki.createCertificate()
  cert.publicKey = keys.publicKey
  cert.serialNumber = randomSerial()
  cert.validity.notBefore = new Date()
  cert.validity.notAfter = new Date()
  cert.validity.notAfter.setFullYear(cert.validity.notBefore.getFullYear() + 1)

  cert.setSubject([
    { name: 'commonName', value: hostname },
    { name: 'organizationName', value: 'Token Meter' }
  ])
  cert.setIssuer(caCert.subject.attributes)

  cert.setExtensions([
    { name: 'basicConstraints', cA: false },
    { name: 'keyUsage', digitalSignature: true, keyEncipherment: true },
    { name: 'extKeyUsage', serverAuth: true },
    { name: 'subjectAltName', altNames: [{ type: 2, value: hostname }] }
  ])

  cert.sign(caKey, forge.md.sha256.create())

  return {
    key: forge.pki.privateKeyToPem(keys.privateKey),
    cert: forge.pki.certificateToPem(cert)
  }
}
