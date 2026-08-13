/**
 * 集成测试 — HTTPS MITM 解密链路
 *
 * 覆盖 HTTP 集成测试未触及的 MITM 独有逻辑：
 *   1. CONNECT 隧道建立（200 Connection Established）
 *   2. isLLMHost 域名白名单判定 → 命中则 MITM
 *   3. 双 TLS 握手（代理用伪造 host 证书对客户端扮演目标服务器）
 *   4. 解密后的 HTTP 请求路由到 forwardRequest，计量并透传
 *
 * 说明与取舍：
 *   - electron 的 app.getPath/safeStorage 在纯 Node 下为 undefined，故在此 mock，
 *     使 cert.ts 的 getOrCreateCA() 能写入临时目录。
 *   - MITM 转发目标是白名单真实域名（如 api.openai.com），生产代码 https.request
 *     会校验上游证书且无法在测试中连外网。为保持自包含，仅将「代理→上游」的
 *     HTTPS 连接通过 spy 重定向到本地 HTTP mock，其余（隧道/握手/解密/计量）均为真实路径。
 */

import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import * as http from 'http'
import * as net from 'net'
import * as tls from 'tls'
import { rmSync } from 'fs'

// 临时证书目录（在 mock 注册前计算，供 electron mock 使用）
const { certsRoot, state } = vi.hoisted(() => {
  const fs = require('node:fs')
  const os = require('node:os')
  const path = require('node:path')
  return {
    certsRoot: fs.mkdtempSync(path.join(os.tmpdir(), 'token-meter-ca-')),
    state: { mockPort: 0 }
  }
})

vi.mock('electron', () => ({
  app: { getPath: () => certsRoot },
  safeStorage: { isEncryptionAvailable: () => false }
}))

// 将「代理→上游」的 HTTPS 连接重定向到本地 HTTP mock（自包含，避免真实外网与证书校验）
vi.mock('https', () => {
  const http = require('node:http')
  return {
    request: (options: any, callback?: any) =>
      http.request(
        {
          host: '127.0.0.1',
          port: state.mockPort,
          method: options.method,
          path: options.path,
          headers: options.headers
        },
        callback
      )
  }
})

import { ProxyServer } from '../main/proxy/server'
import type { CapturedUsage } from '../main/proxy/interceptor'

let proxy: ProxyServer
let proxyPort: number
let mockServer: http.Server
let mockPort: number

/** 探测一个空闲端口 */
function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer()
    srv.once('error', reject)
    srv.listen(0, '127.0.0.1', () => {
      const port = (srv.address() as net.AddressInfo).port
      srv.close(() => resolve(port))
    })
  })
}

/** 返回一个在 onUsage 首次触发时 resolve 的 Promise */
function captureUsage(proxy: ProxyServer): Promise<CapturedUsage> {
  return new Promise((resolve) => {
    proxy.onUsage((usage) => resolve(usage))
  })
}

/**
 * 通过代理的 CONNECT 隧道发起一次 HTTPS（MITM 解密）请求。
 * 手动完成：TCP → CONNECT → TLS 握手 → HTTP over TLS，返回解析后的状态码与响应体。
 */
function mitmHttpRequest(opts: {
  proxyPort: number
  hostname: string
  port: number
  method: string
  path: string
  body?: string
  headers?: Record<string, string>
}): Promise<{ status: number; body: string }> {
  const { proxyPort, hostname, port, method, path, body, headers } = opts

  return new Promise((resolve, reject) => {
    const socket = net.connect(proxyPort, '127.0.0.1')
    let settled = false

    const timer = setTimeout(() => fail(new Error('MITM 请求超时')), 4000)

    const fail = (err: Error) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      socket.destroy()
      reject(err)
    }

    socket.once('connect', () => {
      socket.write(`CONNECT ${hostname}:${port} HTTP/1.1\r\nHost: ${hostname}:${port}\r\n\r\n`)
    })
    socket.once('error', fail)

    let tunnelBuf = Buffer.alloc(0)
    const onTunnelData = (chunk: Buffer) => {
      tunnelBuf = Buffer.concat([tunnelBuf, chunk])
      const idx = tunnelBuf.indexOf('\r\n\r\n')
      if (idx === -1) return

      const head = tunnelBuf.slice(0, idx).toString('latin1')
      if (!/200 Connection Established/i.test(head)) {
        fail(new Error('CONNECT 未建立: ' + head.trim()))
        return
      }
      const rest = tunnelBuf.slice(idx + 4)
      socket.removeListener('data', onTunnelData)

      // 升级 TLS：代理此时已完成对客户端的伪造证书握手准备
      const tlsSocket = tls.connect(
        { socket, servername: hostname, rejectUnauthorized: false },
        () => {
          // TLS 握手成功，发送明文 HTTP 请求
          const reqHeaders: Record<string, string> = {
            Host: `${hostname}:${port}`,
            'Content-Length': String(body ? Buffer.byteLength(body) : 0),
            Connection: 'close',
            ...(headers || {})
          }
          const lines = [`${method} ${path} HTTP/1.1`]
          for (const [k, v] of Object.entries(reqHeaders)) lines.push(`${k}: ${v}`)
          tlsSocket.write(lines.join('\r\n') + '\r\n\r\n')
          if (body) tlsSocket.write(body)
        }
      )
      tlsSocket.on('error', fail)

      let respBuf = Buffer.alloc(0)
      tlsSocket.on('data', (chunk: Buffer) => (respBuf = Buffer.concat([respBuf, chunk])))
      tlsSocket.on('end', () => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        const text = respBuf.toString('utf-8')
        const sep = text.indexOf('\r\n\r\n')
        const head = sep === -1 ? text : text.slice(0, sep)
        const respBody = sep === -1 ? '' : text.slice(sep + 4)
        const statusLine = head.split('\r\n')[0] || ''
        const status = parseInt(statusLine.split(' ')[1] || '0', 10)
        resolve({ status, body: respBody })
      })

      if (rest.length) tlsSocket.unshift(rest)
    }
    socket.on('data', onTunnelData)
  })
}

beforeAll(async () => {
  proxyPort = await getFreePort()
  proxy = new ProxyServer({ port: proxyPort, mitmEnabled: true })
  await proxy.start()

  // 本地 mock 上游：按 path 区分 JSON / SSE 响应
  mockServer = http.createServer((req, res) => {
    if ((req.url || '').includes('stream')) {
      const sseBody = [
        'data: {"choices":[{"delta":{"content":"你"}}]}',
        '',
        'data: {"model":"deepseek-chat","usage":{"prompt_tokens":50,"completion_tokens":30,"total_tokens":80}}',
        '',
        'data: [DONE]'
      ].join('\n')
      res.writeHead(200, { 'content-type': 'text/event-stream' })
      res.end(sseBody)
    } else {
      const body = JSON.stringify({
        id: 'chatcmpl-mitm',
        model: 'gpt-4o',
        usage: { prompt_tokens: 300, completion_tokens: 150, total_tokens: 450 }
      })
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(body)
    }
  })
  await new Promise<void>((r) => mockServer.listen(0, '127.0.0.1', () => r()))
  mockPort = (mockServer.address() as net.AddressInfo).port
  state.mockPort = mockPort
})

afterAll(async () => {
  await proxy.stop()
  await new Promise<void>((r) => mockServer.close(() => r()))
  rmSync(certsRoot, { recursive: true, force: true })
})

describe('HTTPS MITM 解密计量', () => {
  it('CONNECT 隧道 + TLS 解密 + 计量 JSON 响应', async () => {
    const usagePromise = captureUsage(proxy)
    const res = await mitmHttpRequest({
      proxyPort,
      hostname: 'api.openai.com',
      port: 443,
      method: 'POST',
      path: '/v1/chat/completions',
      body: JSON.stringify({ model: 'gpt-4o', messages: [{ role: 'user', content: 'hi' }] }),
      headers: { 'Content-Type': 'application/json' }
    })
    const usage = await usagePromise

    expect(res.status).toBe(200)
    expect(res.body).toContain('"model":"gpt-4o"')

    expect(usage.model).toBe('gpt-4o')
    expect(usage.inputTokens).toBe(300)
    expect(usage.outputTokens).toBe(150)
    expect(usage.totalTokens).toBe(450)
    expect(usage.cost).not.toBeNull()
    expect(usage.cost!.usd).toBeGreaterThan(0)
  })

  it('MITM 下解析 SSE 流式响应 usage', async () => {
    const usagePromise = captureUsage(proxy)
    const res = await mitmHttpRequest({
      proxyPort,
      hostname: 'api.openai.com',
      port: 443,
      method: 'POST',
      path: '/v1/chat/completions/stream',
      body: JSON.stringify({ model: 'deepseek-chat', messages: [] }),
      headers: { 'Content-Type': 'application/json' }
    })
    const usage = await usagePromise

    expect(res.status).toBe(200)
    expect(usage.model).toBe('deepseek-chat')
    expect(usage.inputTokens).toBe(50)
    expect(usage.outputTokens).toBe(30)
    expect(usage.totalTokens).toBe(80)
  })
})
