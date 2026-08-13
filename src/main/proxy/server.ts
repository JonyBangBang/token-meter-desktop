/**
 * HTTP/HTTPS 代理服务器
 *
 * HTTP:  直接转发 + 拦截响应体 + 解析 AI API Token usage
 * HTTPS: CONNECT 隧道；命中 LLM 域名白名单时进行 MITM 解密（可选，默认关闭），
 *        其余域名直通（保留 TLS 端到端加密）。
 *
 * 使用方式:
 *   const proxy = new ProxyServer({ port: 7890, mitmEnabled: true })
 *   proxy.onUsage((usage) => { ... })
 *   await proxy.start()
 */

import * as http from 'http'
import * as https from 'https'
import * as net from 'net'
import * as tls from 'tls'
import * as url from 'url'
import { analyzeTraffic, type UsageCallback } from './interceptor'
import { BufferAccumulator } from './buffer-accumulator'
import { isLLMApiRequest, isLLMHost } from '../../shared/parsers/url-matcher'
import { getOrCreateCA, createHostCert, type CertPair } from './cert'

export interface ProxyOptions {
  port: number
  host?: string
  /** 是否启用 HTTPS MITM 解密（需用户安装 CA 证书） */
  mitmEnabled?: boolean
}

export class ProxyServer {
  private server: http.Server | null = null
  private usageCallbacks: UsageCallback[] = []
  private running = false
  private port: number
  private host: string
  private mitmEnabled: boolean
  private ca: CertPair | null = null
  private mitmServer: http.Server | null = null
  private mitmTargets = new WeakMap<net.Socket, { hostname: string; port: number }>()

  constructor(options: ProxyOptions) {
    this.port = options.port
    this.host = options.host || '127.0.0.1'
    this.mitmEnabled = options.mitmEnabled ?? false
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

  setMitmEnabled(enabled: boolean): void {
    this.mitmEnabled = enabled
  }

  async start(): Promise<void> {
    if (this.running) return

    this.server = http.createServer((req, res) => this.handleHttp(req, res))
    this.server.on('connect', (req, socket, head) => this.handleConnect(req, socket as net.Socket, head))
    this.server.on('error', (err) => console.error('[TokenMeter] 代理错误:', err.message))

    return new Promise((resolve, reject) => {
      this.server!.listen(this.port, this.host, () => {
        this.running = true
        console.log(`[TokenMeter] 代理已启动: ${this.host}:${this.port}${this.mitmEnabled ? ' (MITM 已启用)' : ''}`)
        resolve()
      })
      this.server!.on('error', reject)
    })
  }

  async stop(): Promise<void> {
    if (!this.running || !this.server) return
    return new Promise((resolve) => {
      this.mitmServer?.close()
      this.mitmServer = null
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
    this.forwardRequest(
      {
        hostname: target.hostname,
        port: parseInt(target.port || (target.protocol === 'https:' ? '443' : '80'), 10),
        path: target.path || '/',
        secure: target.protocol === 'https:'
      },
      reqUrl,
      clientReq,
      clientRes
    )
  }

  // ===== HTTPS CONNECT =====

  private handleConnect(req: http.IncomingMessage, clientSocket: net.Socket, head: Buffer): void {
    const [hostname, portStr] = (req.url || '').split(':')
    const port = parseInt(portStr || '443', 10)

    if (!hostname) {
      clientSocket.end('HTTP/1.1 400 Bad Request\r\n\r\n')
      return
    }

    // 命中白名单且开启 MITM → 解密
    if (this.mitmEnabled && isLLMHost(hostname)) {
      if (head && head.length) clientSocket.unshift(head)
      this.mitm(clientSocket, hostname, port)
      return
    }

    // 其余域名：直通隧道（保留 TLS 端到端加密）
    const serverSocket = net.connect(port, hostname, () => {
      clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n')
      if (head && head.length) serverSocket.write(head)
      clientSocket.pipe(serverSocket)
      serverSocket.pipe(clientSocket)
    })

    serverSocket.on('error', () => clientSocket.destroy())
    clientSocket.on('error', () => serverSocket.destroy())
  }

  // ===== HTTPS MITM：双 TLS 握手 =====

  private getCA(): CertPair {
    if (!this.ca) this.ca = getOrCreateCA()
    return this.ca
  }

  /** 解密后的请求统一在此处理，复用 forwardRequest 的转发+分析逻辑 */
  private ensureMitmServer(): http.Server {
    if (!this.mitmServer) {
      this.mitmServer = http.createServer((req, res) => {
        const target = this.mitmTargets.get(req.socket)
        if (!target) {
          res.writeHead(500).end('MITM target missing')
          return
        }
        const path = req.url || '/'
        const reqUrl = 'https://' + target.hostname + path
        this.forwardRequest(
          { hostname: target.hostname, port: target.port, path, secure: true },
          reqUrl,
          req,
          res
        )
      })
      this.mitmServer.on('clientError', (_err, socket) => {
        if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n')
      })
    }
    return this.mitmServer
  }

  private mitm(clientSocket: net.Socket, hostname: string, port: number): void {
    clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n')

    const hostCert = createHostCert(hostname, this.getCA())
    // 服务器侧 TLS：对客户端扮演目标服务器，用伪造证书解密
    const tlsSocket = new tls.TLSSocket(clientSocket, {
      isServer: true,
      secureContext: tls.createSecureContext({ key: hostCert.key, cert: hostCert.cert }),
      ALPNProtocols: ['http/1.1'] // LLM API 均为 HTTP/1.1，避免 h2 解析问题
    })
    tlsSocket.on('error', () => clientSocket.destroy())

    this.mitmTargets.set(tlsSocket, { hostname, port })
    this.ensureMitmServer().emit('connection', tlsSocket)
  }

  // ===== 通用转发 + 分析（HTTP 与 MITM 解密共用） =====

  private forwardRequest(
    target: { hostname: string; port: number; path: string; secure: boolean },
    reqUrl: string,
    clientReq: http.IncomingMessage,
    clientRes: http.ServerResponse
  ): void {
    const isLLM = isLLMApiRequest(reqUrl)
    // 仅对 LLM 请求收集 body 用于分析；普通请求直接透传不缓冲
    const reqBuf = isLLM ? new BufferAccumulator() : null
    let reqBody: string | null = null

    const options: https.RequestOptions = {
      hostname: target.hostname,
      port: target.port,
      path: target.path,
      method: clientReq.method,
      headers: this.cleanHeaders(clientReq.headers, isLLM)
    }

    const proto = target.secure ? https : http
    const proxyReq = proto.request(options, (proxyRes) => {
      // 先回写状态与响应头，让流式响应可以边收边发给客户端
      clientRes.writeHead(proxyRes.statusCode || 200, proxyRes.headers)

      const resBuf = isLLM ? new BufferAccumulator() : null
      proxyRes.on('data', (chunk: Buffer) => {
        clientRes.write(chunk) // 立即透传，保留流式体验
        resBuf?.push(chunk)    // 同时累积用于解析 usage
      })
      proxyRes.on('end', () => {
        if (resBuf) {
          const resBody = resBuf.toString()
          if (resBody) {
            const resHeaders = this.headersToRecord(proxyRes.headers)
            analyzeTraffic(reqUrl, reqBody ?? '', resBody, resHeaders, (usage) => {
              this.emitUsage(usage)
            })
          }
        }
        clientRes.end()
      })
      proxyRes.on('error', (err) => {
        clientRes.destroy(err)
      })
    })

    proxyReq.on('error', (err) => {
      if (!clientRes.headersSent) {
        clientRes.writeHead(502).end('Proxy Error: ' + err.message)
      } else {
        clientRes.destroy()
      }
    })

    // 请求体边收边转发（普通请求不缓冲）
    clientReq.on('data', (chunk: Buffer) => {
      reqBuf?.push(chunk)
      proxyReq.write(chunk)
    })
    clientReq.on('end', () => {
      if (reqBuf) reqBody = reqBuf.toString()
      proxyReq.end()
    })
    clientReq.on('error', () => proxyReq.destroy())
  }

  // ===== 工具方法 =====

  private cleanHeaders(headers: http.IncomingHttpHeaders, isLLM: boolean): http.OutgoingHttpHeaders {
    const h: http.OutgoingHttpHeaders = { ...headers }
    delete h['proxy-connection']
    delete h['proxy-authorization']
    if (isLLM) {
      // 剔除压缩协商，确保上游返回明文，否则 gzip 内容无法解析 usage
      delete h['accept-encoding']
    }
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
