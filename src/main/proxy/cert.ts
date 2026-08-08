/**
 * CA 证书管理
 *
 * 生成自签名 CA 证书，用于 HTTPS MITM 代理。
 * 首次启动时自动生成，用户需将 CA 证书安装到系统信任链。
 */

import * as forge from 'node-forge'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import { join } from 'path'
import { app } from 'electron'

const CERTS_DIR = join(app.getPath('userData'), 'certs')
const CA_KEY_PATH = join(CERTS_DIR, 'ca-key.pem')
const CA_CERT_PATH = join(CERTS_DIR, 'ca-cert.pem')

export interface CertPair {
  key: string
  cert: string
}

/** 获取或创建 CA 证书（自签名根证书） */
export function getOrCreateCA(): CertPair {
  mkdirSync(CERTS_DIR, { recursive: true })

  if (existsSync(CA_KEY_PATH) && existsSync(CA_CERT_PATH)) {
    return {
      key: readFileSync(CA_KEY_PATH, 'utf-8'),
      cert: readFileSync(CA_CERT_PATH, 'utf-8')
    }
  }

  // 生成 CA 密钥对
  const keys = forge.pki.rsa.generateKeyPair(2048)
  const cert = forge.pki.createCertificate()
  cert.publicKey = keys.publicKey
  cert.serialNumber = '01'
  cert.validity.notBefore = new Date()
  cert.validity.notAfter = new Date()
  cert.validity.notAfter.setFullYear(cert.validity.notBefore.getFullYear() + 10)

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

  writeFileSync(CA_KEY_PATH, keyPem)
  writeFileSync(CA_CERT_PATH, certPem)

  return { key: keyPem, cert: certPem }
}

/** 获取 CA 证书文件路径（用于引导用户安装） */
export function getCACertPath(): string {
  return CA_CERT_PATH
}

/** 为指定主机名生成伪造证书（由 CA 签名） */
export function createHostCert(hostname: string, ca: CertPair): CertPair {
  const caKey = forge.pki.privateKeyFromPem(ca.key)
  const caCert = forge.pki.certificateFromPem(ca.cert)

  const keys = forge.pki.rsa.generateKeyPair(2048)
  const cert = forge.pki.createCertificate()
  cert.publicKey = keys.publicKey
  cert.serialNumber = Date.now().toString(16)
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
    { name: 'subjectAltName', altNames: [{ type: 2, value: hostname }] }
  ])

  cert.sign(caKey, forge.md.sha256.create())

  return {
    key: forge.pki.privateKeyToPem(keys.privateKey),
    cert: forge.pki.certificateToPem(cert)
  }
}
