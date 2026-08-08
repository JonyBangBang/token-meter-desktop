/**
 * 请求/响应拦截与分析
 *
 * 从代理转发的 HTTP 流量中提取 AI API 调用信息。
 * 复用 shared/ 下的解析器（独立副本，不依赖 Chrome 扩展）。
 */

import { isLLMApiRequest } from '../../shared/parsers/url-matcher'
import { extractUsage, type TokenUsage } from '../../shared/parsers/usage-parser'
import { extractModelFromRequest, inferModelFromUrl } from '../../shared/parsers/model-extractor'
import { estimateCost } from '../../shared/pricing'
import { sanitizeRequestBody } from '../../shared/sanitizer'

export interface CapturedUsage {
  model: string
  inputTokens: number
  outputTokens: number
  totalTokens: number
  timestamp: number
  cost: { usd: number; cny: number } | null
}

export type UsageCallback = (usage: CapturedUsage) => void

/**
 * 分析 HTTP 请求/响应对，提取 Token usage。
 * 供代理服务器在收到响应时调用。
 */
export function analyzeTraffic(
  url: string,
  requestBody: string,
  responseBody: string,
  responseHeaders: Record<string, string>,
  onUsage: UsageCallback
): void {
  if (!isLLMApiRequest(url)) return

  // 尝试解析响应 JSON
  let responseJson: any = null
  try {
    responseJson = JSON.parse(responseBody)
  } catch {
    // 非 JSON 响应（如 SSE 流），尝试提取 data: 行
    responseJson = extractFromSSE(responseBody)
  }

  if (!responseJson) return

  const usage = extractUsage(responseJson)
  if (usage) {
    // API 返回了 usage 字段
    const reqModel = extractModelFromRequest(requestBody)
    if (usage.model === 'unknown' && reqModel) {
      usage.model = reqModel
    }
    if (usage.model === 'unknown') {
      usage.model = inferModelFromUrl(url) || 'unknown'
    }

    const cost = estimateCost(usage.model, usage.inputTokens, usage.outputTokens)
    onUsage({
      model: usage.model,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      totalTokens: usage.totalTokens,
      timestamp: Date.now(),
      cost
    })
  }
}

/**
 * 分析 SSE 流式响应文本，尝试从中提取 usage 信息。
 */
function extractFromSSE(text: string): any | null {
  const lines = text.split('\n')
  let lastData: any = null

  for (const line of lines) {
    let jsonStr: string | null = null
    if (line.startsWith('data: ')) {
      jsonStr = line.slice(6).trim()
    } else if (line.startsWith('data:')) {
      jsonStr = line.slice(5).trim()
    }
    if (!jsonStr || jsonStr === '[DONE]') continue

    try {
      const data = JSON.parse(jsonStr)
      if (data.usage) lastData = data
      if (data.message?.usage) {
        lastData = { usage: data.message.usage, model: data.model }
      }
    } catch {
      // skip malformed JSON
    }
  }

  return lastData
}

/**
 * 判断响应是否为 SSE 流
 */
export function isSSEResponse(headers: Record<string, string>): boolean {
  const ct = headers['content-type'] || ''
  return ct.includes('text/event-stream')
}

/**
 * 判断是否为 JSON 响应
 */
export function isJsonResponse(headers: Record<string, string>): boolean {
  const ct = headers['content-type'] || ''
  return ct.includes('application/json')
}
