/**
 * API 响应 Usage 解析器
 *
 * 支持 10+ 种主流 API 响应格式的 Token usage 提取。
 */

import { estimateCost, type CostEstimate } from '../pricing';

export interface TokenUsage {
  model: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  timestamp: number;
  source: 'api' | 'local';
  cost: CostEstimate | null;
}

/**
 * 从 API 响应 JSON 中提取 Token usage
 *
 * 支持格式:
 *   1. OpenAI 兼容 (prompt_tokens / completion_tokens)
 *      → OpenAI / DeepSeek / xAI / Mistral / 百川 / 零一万物 / Perplexity / 豆包
 *   2. Anthropic (input_tokens / output_tokens)
 *   3. 通义千问 DashScope (camelCase: inputTokens / outputTokens)
 *   4. ChatGPT Web (嵌套在 message.usage)
 *   5. 通义千问 DashScope (嵌套在 output.usage)
 *   6. 通义千问 Web SSE (extra_info.chat_odps.total_usage)
 *   7. Cohere v2 (usage.billed_units / usage.tokens)
 *   8. Google Gemini (usageMetadata)
 *   9. 百度文心 千帆 (usage 嵌套变体)
 *   10. 兜底: 任何含 usage 字段的对象
 */
export function extractUsage(data: any): TokenUsage | null {
  if (!data) return null;

  let model: string = data.model || data.model_type || 'unknown';
  // DeepSeek Web 的 model_type=default → deepseek-chat
  if (model === 'default') model = 'deepseek-chat';
  let inputTokens = 0;
  let outputTokens = 0;
  let found = false;

  // 格式 1: OpenAI 兼容 (prompt_tokens / completion_tokens)
  if (data.usage && data.usage.prompt_tokens !== undefined) {
    inputTokens = data.usage.prompt_tokens;
    outputTokens = data.usage.completion_tokens || 0;
    found = true;
  }

  // 格式 2: Anthropic (input_tokens / output_tokens)
  if (!found && data.usage && data.usage.input_tokens !== undefined && data.usage.prompt_tokens === undefined) {
    inputTokens = data.usage.input_tokens;
    outputTokens = data.usage.output_tokens || 0;
    found = true;
  }

  // 格式 3: 通义千问 DashScope (camelCase: inputTokens / outputTokens)
  if (!found && data.usage && data.usage.inputTokens !== undefined) {
    inputTokens = data.usage.inputTokens;
    outputTokens = data.usage.outputTokens || 0;
    found = true;
  }

  // 格式 4: 嵌套在 message 中 (ChatGPT Web)
  if (!found && data.message && data.message.usage) {
    const u = data.message.usage;
    inputTokens = u.prompt_tokens || u.input_tokens || u.inputTokens || 0;
    outputTokens = u.completion_tokens || u.output_tokens || u.outputTokens || 0;
    model = data.model || data.message.model || data.model_type || model;
    found = true;
  }

  // 格式 5: 通义千问 DashScope 嵌套在 output 中
  if (!found && data.output && data.output.usage) {
    const u = data.output.usage;
    inputTokens = u.input_tokens || u.inputTokens || 0;
    outputTokens = u.output_tokens || u.outputTokens || 0;
    found = true;
  }

  // 格式 6: 通义千问 Web SSE (extra_info.chat_odps.total_usage)
  const qwOdps =
    data.extra_info?.chat_odps?.total_usage ||
    data.data?.extra_info?.chat_odps?.total_usage;
  if (!found && qwOdps) {
    inputTokens = qwOdps.prompt_tokens || qwOdps.input_tokens || 0;
    outputTokens = qwOdps.completion_tokens || qwOdps.output_tokens || 0;
    const qwModel =
      data.extra_info?.chat_odps?.model_info?.model ||
      data.data?.extra_info?.chat_odps?.model_info?.model;
    model = qwModel || data.model || model;
    found = true;
  }

  // 格式 7: Cohere v2 (usage.billed_units / usage.tokens)
  if (!found && data.usage && (data.usage.billed_units || data.usage.tokens)) {
    const units = data.usage.billed_units || data.usage.tokens;
    inputTokens = units.input_tokens || 0;
    outputTokens = units.output_tokens || 0;
    if (!model || model === 'unknown') {
      model = data.model || data.response_id?.split('-')[1] || model;
    }
    found = true;
  }

  // 格式 8: Google Gemini (usageMetadata)
  if (!found && data.usageMetadata) {
    inputTokens = data.usageMetadata.promptTokenCount || 0;
    outputTokens = data.usageMetadata.candidatesTokenCount || data.usageMetadata.totalTokenCount
      ? (data.usageMetadata.totalTokenCount || 0) - (data.usageMetadata.promptTokenCount || 0)
      : 0;
    if (inputTokens > 0 || outputTokens > 0) found = true;
  }

  // 格式 9: 百度文心 千帆 (usage 嵌套在 result 中)
  if (!found && data.result && data.result.usage) {
    const u = data.result.usage;
    inputTokens = u.prompt_tokens || u.input_tokens || 0;
    outputTokens = u.completion_tokens || u.output_tokens || 0;
    model = data.result.model || data.model || model;
    found = true;
  }

  // 格式 10: 豆包 Web SSE 最终帧 (usage 在顶层)
  if (!found && data.usage && typeof data.usage === 'object') {
    inputTokens = data.usage.prompt_tokens || data.usage.input_tokens || data.usage.inputTokens
      || data.usage.promptTokens || 0;
    outputTokens = data.usage.completion_tokens || data.usage.output_tokens || data.usage.outputTokens
      || data.usage.completionTokens || 0;
    if (inputTokens > 0 || outputTokens > 0) found = true;
  }

  if (!found) return null;

  const totalTokens = inputTokens + outputTokens;

  return {
    model,
    inputTokens,
    outputTokens,
    totalTokens,
    timestamp: Date.now(),
    source: 'api',
    cost: estimateCost(model, inputTokens, outputTokens),
  };
}
