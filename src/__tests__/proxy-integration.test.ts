/**
 * 集成测试 — 代理转发 → 拦截 → 解析 → 定价 端到端链路
 *
 * 与单元测试不同，这里启动真实的 ProxyServer 与本地 mock 上游服务器，
 * 通过真实 socket 转发一个 LLM API 请求/响应对，验证:
 *   1. 响应体被正确透传回客户端
 *   2. usage 被正确解析并回调 onUsage（model / input / output / total / cost）
 *   3. 非 LLM 请求直通且不计量
 *   4. SSE 流式响应能解析出最终 usage 帧
 *
 * 仅覆盖 HTTP 转发路径（不涉及 HTTPS MITM，避免依赖 CA 证书与 Electron 运行时）。
 */

import { describe, it, expect } from 'vitest'
import * as http from 'http'
import * as net from 'net'
import { ProxyServer } from '../main/proxy/server'
import type { CapturedUsage } from '../main/proxy/interceptor'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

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

/** 启动一个本地 mock 上游 LLM API 服务器 */
async function startMockUpstream(
  handler: (req: http.IncomingMessage, res: http.ServerResponse) => void
): Promise<{ server: http.Server; port: number }> {
  const server = http.createServer(handler)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
  const port = (server.address() as net.AddressInfo).port
  return { server, port }
}

function closeServer(server: http.Server): Promise<void> {
  return new Promise((resolve) => server.close(() => resolve()))
}

/** 启动一个独立的代理实例（每个用例隔离，避免回调累积） */
async function startProxy(): Promise<{ proxy: ProxyServer; port: number }> {
  const port = await getFreePort()
  const proxy = new ProxyServer({ port })
  await proxy.start()
  return { proxy, port }
}

interface ProxyResponse {
  status: number
  headers: http.IncomingHttpHeaders
  body: string
}

/** 通过代理发送一个 HTTP 请求；targetUrl 需为绝对 URI（HTTP 代理语义） */
function requestThroughProxy(
  proxyPort: number,
  targetUrl: string,
  opts: { method?: string; body?: string; headers?: Record<string, string> } = {}
): Promise<ProxyResponse> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port: proxyPort,
        method: opts.method || 'GET',
        path: targetUrl,
        headers: opts.headers
      },
      (res) => {
        let body = ''
        res.setEncoding('utf-8')
        res.on('data', (chunk: string) => (body += chunk))
        res.on('end', () => resolve({ status: res.statusCode || 0, headers: res.headers, body }))
      }
    )
    req.on('error', reject)
    if (opts.body) req.write(opts.body)
    req.end()
  })
}

/** 返回一个在 onUsage 首次触发时 resolve 的 Promise */
function captureUsage(proxy: ProxyServer): Promise<CapturedUsage> {
  return new Promise((resolve) => {
    proxy.onUsage((usage) => resolve(usage))
  })
}

describe('代理端到端计量（ProxyServer 集成）', () => {
  it('计量 OpenAI JSON 响应并透传原始响应体', async () => {
    const responseBody = JSON.stringify({
      id: 'chatcmpl-1',
      model: 'gpt-4o',
      choices: [{ message: { role: 'assistant', content: '你好' } }],
      usage: { prompt_tokens: 120, completion_tokens: 80, total_tokens: 200 }
    })

    const upstream = await startMockUpstream((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(responseBody)
    })
    const { proxy, port } = await startProxy()

    try {
      const usagePromise = captureUsage(proxy)
      const target = `http://127.0.0.1:${upstream.port}/v1/chat/completions`
      const res = await requestThroughProxy(port, target, {
        method: 'POST',
        body: JSON.stringify({ model: 'gpt-4o', messages: [{ role: 'user', content: 'hi' }] }),
        headers: { 'content-type': 'application/json' }
      })
      const usage = await usagePromise

      // 响应体原样透传
      expect(res.status).toBe(200)
      expect(res.body).toBe(responseBody)

      // usage 正确解析
      expect(usage.model).toBe('gpt-4o')
      expect(usage.inputTokens).toBe(120)
      expect(usage.outputTokens).toBe(80)
      expect(usage.totalTokens).toBe(200)

      // 定价成功估算
      expect(usage.cost).not.toBeNull()
      expect(usage.cost!.usd).toBeGreaterThan(0)
    } finally {
      await proxy.stop()
      await closeServer(upstream.server)
    }
  })

  it('响应缺失 model 时从请求体提取模型名', async () => {
    const upstream = await startMockUpstream((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 } }))
    })
    const { proxy, port } = await startProxy()

    try {
      const usagePromise = captureUsage(proxy)
      const target = `http://127.0.0.1:${upstream.port}/v1/chat/completions`
      await requestThroughProxy(port, target, {
        method: 'POST',
        body: JSON.stringify({ model: 'claude-sonnet-5', messages: [] }),
        headers: { 'content-type': 'application/json' }
      })
      const usage = await usagePromise

      expect(usage.model).toBe('claude-sonnet-5')
      expect(usage.inputTokens).toBe(10)
      expect(usage.outputTokens).toBe(20)
      expect(usage.totalTokens).toBe(30)
    } finally {
      await proxy.stop()
      await closeServer(upstream.server)
    }
  })

  it('非 LLM 请求直通且不触发计量', async () => {
    const upstream = await startMockUpstream((_req, res) => {
      res.writeHead(200, { 'content-type': 'text/plain' })
      res.end('ok')
    })
    const { proxy, port } = await startProxy()
    const emitted: CapturedUsage[] = []
    proxy.onUsage((u) => emitted.push(u))

    try {
      const target = `http://127.0.0.1:${upstream.port}/health`
      const res = await requestThroughProxy(port, target, { method: 'GET' })

      expect(res.status).toBe(200)
      expect(res.body).toBe('ok')

      // 留出足够时间确认没有 usage 事件被触发
      await sleep(150)
      expect(emitted).toHaveLength(0)
    } finally {
      await proxy.stop()
      await closeServer(upstream.server)
    }
  })

  it('解析 SSE 流式响应的最终 usage 帧', async () => {
    const sseBody = [
      'data: {"choices":[{"delta":{"content":"你"}}]}',
      '',
      'data: {"model":"deepseek-chat","usage":{"prompt_tokens":50,"completion_tokens":30,"total_tokens":80}}',
      '',
      'data: [DONE]'
    ].join('\n')

    const upstream = await startMockUpstream((_req, res) => {
      res.writeHead(200, { 'content-type': 'text/event-stream' })
      res.end(sseBody)
    })
    const { proxy, port } = await startProxy()

    try {
      const usagePromise = captureUsage(proxy)
      const target = `http://127.0.0.1:${upstream.port}/v1/chat/completions`
      const res = await requestThroughProxy(port, target, {
        method: 'POST',
        body: JSON.stringify({ model: 'deepseek-chat', messages: [] }),
        headers: { 'content-type': 'application/json' }
      })
      const usage = await usagePromise

      expect(res.body).toBe(sseBody)
      expect(usage.model).toBe('deepseek-chat')
      expect(usage.inputTokens).toBe(50)
      expect(usage.outputTokens).toBe(30)
      expect(usage.totalTokens).toBe(80)
    } finally {
      await proxy.stop()
      await closeServer(upstream.server)
    }
  })
})
