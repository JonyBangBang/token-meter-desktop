/**
 * HTTP/HTTPS 代理服务器
 *
 * HTTP:  直接转发 + 拦截响应体 + 解析 AI API Token usage
 * HTTPS: CONNECT 隧道直通（不解密，保留 TLS 端到端加密）
 *        MITM 解密为后续可选功能
 *
 * 使用方式:
 *   const proxy = new ProxyServer({ port: 7890 })
 *   proxy.onUsage((usage) => { ... })
 *   await proxy.start()
 */

import * as http from 'http'
import * as https from 'https'
import * as net from 'net'
import * as url from 'url'
import { analyzeTraffic, type UsageCallback } from './interceptor'

export interface ProxyOptions {
  port: number
  host?: string
}

export class ProxyServer {
  private server: http.Server | null = null
  private usageCallbacks: UsageCallback[] = []
  private running = false
  private port: number
  private host: string

  constructor(options: ProxyOptions) {
    this.port = options.port
    this.host = options.host || '127.0.0.1'
  }

  onUsage(cb: UsageCallback): void {
    this.usageCallbacks.push(cb)
  }

  isRunning(): boolean {
    return this.running
  }

  getPort(): number {
    return this.port
  }

  async start(): Promise<void> {
    if (this.running) return

    this.server = http.createServer((req, res) => this.handleHttp(req, res))
    this.server.on('connect', (req, socket, head) => this.handleConnect(req, socket as net.Socket))
    this.server.on('error', (err) => console.error('[TokenMeter] 代理错误:', err.message))

    return new Promise((resolve, reject) => {
      this.server!.listen(this.port, this.host, () => {
        this.running = true
        console.log(`[TokenMeter] 代理已启动: ${this.host}:${this.port}`)
        resolve()
      })
      this.server!.on('error', reject)
    })
  }

  async stop(): Promise<void> {
    if (!this.running || !this.server) return
    return new Promise((resolve) => {
      this.server!.close(() => {
        this.running = false
        this.server = null
        console.log('[TokenMeter] 代理已停止')
        resolve()
      })
    })
  }

  private emitUsage(usage: Parameters<UsageCallback>[0]): void {
    for (const cb of this.usageCallbacks) {
      try { cb(usage) } catch { /* ignore */ }
    }
  }

  // ===== HTTP: 直接转发 + 拦截 =====

  private handleHttp(clientReq: http.IncomingMessage, clientRes: http.ServerResponse): void {
    const reqUrl = clientReq.url || ''
    const target = url.parse(reqUrl)
    if (!target.hostname) {
      clientRes.writeHead(400).end('Bad Request')
      return
    }

    // 收集请求体
    const reqChunks: string[] = []
    clientReq.on('data', (chunk: Buffer) => reqChunks.push(chunk.toString()))

    clientReq.on('end', () => {
      const reqBody = reqChunks.join('')

      const options: https.RequestOptions = {
        hostname: target.hostname!,
        port: target.port || (target.protocol === 'https:' ? 443 : 80),
        path: target.path,
        method: clientReq.method,
        headers: this.cleanHeaders(clientReq.headers)
      }

      const proto = target.protocol === 'https:' ? https : http
      const proxyReq = proto.request(options, (proxyRes) => {
        // 收集响应体
        const resChunks: Buffer[] = []
        proxyRes.on('data', (chunk: Buffer) => resChunks.push(chunk))
        proxyRes.on('end', () => {
          const resBody = Buffer.concat(resChunks).toString('utf-8')

          // 分析 AI API 流量
          const resHeaders = this.headersToRecord(proxyRes.headers)
          analyzeTraffic(reqUrl, reqBody, resBody, resHeaders, (usage) => {
            this.emitUsage(usage)
          })

          // 转发响应
          clientRes.writeHead(proxyRes.statusCode || 200, proxyRes.headers)
          clientRes.end(resBody)
        })
      })

      proxyReq.on('error', (err) => {
        if (!clientRes.headersSent) {
          clientRes.writeHead(502).end('Proxy Error: ' + err.message)
        }
      })

      if (reqBody) proxyReq.write(reqBody)
      proxyReq.end()
    })
  }

  // ===== HTTPS CONNECT: 直通隧道 =====

  private handleConnect(req: http.IncomingMessage, clientSocket: net.Socket): void {
    const [hostname, portStr] = (req.url || '').split(':')
    const port = parseInt(portStr || '443', 10)

    if (!hostname) {
      clientSocket.end('HTTP/1.1 400 Bad Request\r\n\r\n')
      return
    }

    const serverSocket = net.connect(port, hostname, () => {
      clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n')
      clientSocket.pipe(serverSocket).pipe(clientSocket)
    })

    serverSocket.on('error', () => clientSocket.destroy())
    clientSocket.on('error', () => serverSocket.destroy())
  }

  // ===== 工具方法 =====

  private cleanHeaders(headers: http.IncomingHttpHeaders): http.OutgoingHttpHeaders {
    const h = { ...headers }
    delete h['proxy-connection']
    delete h['proxy-authorization']
    return h
  }

  private headersToRecord(headers: http.IncomingHttpHeaders): Record<string, string> {
    const r: Record<string, string> = {}
    for (const [k, v] of Object.entries(headers)) {
      if (v !== undefined) r[k] = Array.isArray(v) ? v.join(', ') : v
    }
    return r
  }
}
