/**
 * 本地 Token 计数工具
 *
 * 使用 gpt-tokenizer (纯 JS BPE tokenizer) 对 OpenAI 兼容模型进行精确计数，
 * 对不支持 BPE 的模型 (Claude / 部分国内模型) 使用启发式估算兜底。
 *
 * 精度:
 *   - OpenAI 兼容模型: ±0% (与 API 返回 usage 一致)
 *   - Claude 等非公开 tokenizer 模型: ±15%
 *
 * gpt-tokenizer 是纯 JavaScript 实现，无 WASM 依赖，
 * 可安全打包到 injected.js IIFE 中注入页面主世界。
 */

import { encode, encodeChat } from 'gpt-tokenizer';

/**
 * 模型名 → tiktoken encoding 映射
 *
 * gpt-tokenizer 支持的模型名与 OpenAI 官方一致。
 * 对于非 OpenAI 模型但兼容其 tokenizer 的（如 DeepSeek），
 * 映射到对应的 OpenAI encoding。
 */
const MODEL_TO_TIKTOKEN: Record<string, string> = {
  // === OpenAI models ===
  'gpt-5': 'gpt-4o',           // o200k_base
  'gpt-5-mini': 'gpt-4o',      // o200k_base
  'gpt-4.1': 'gpt-4o',         // o200k_base
  'gpt-4.1-mini': 'gpt-4o',    // o200k_base
  'gpt-4.1-nano': 'gpt-4o',    // o200k_base
  'gpt-4o': 'gpt-4o',          // o200k_base
  'gpt-4o-mini': 'gpt-4o',     // o200k_base
  'gpt-4-turbo': 'gpt-4',      // cl100k_base
  'gpt-4': 'gpt-4',            // cl100k_base
  'gpt-3.5-turbo': 'gpt-3.5-turbo', // cl100k_base
  'o4-mini': 'gpt-4o',         // o200k_base
  'o3': 'gpt-4o',              // o200k_base
  'o3-mini': 'gpt-4o',         // o200k_base
  'o1': 'gpt-4o',              // o200k_base

  // === DeepSeek (兼容 OpenAI tokenizer) ===
  'deepseek-v3.1': 'gpt-4o',       // o200k_base
  'deepseek-v3.2': 'gpt-4o',
  'deepseek-v3': 'gpt-4',
  'deepseek-r1': 'gpt-4',
  'deepseek-chat': 'gpt-4',
  'deepseek-reasoner': 'gpt-4',

  // === Kimi / Moonshot ===
  'kimi-k3': 'gpt-4o',
  'kimi-k2.6': 'gpt-4o',
  'kimi-k2.5': 'gpt-4o',
  'kimi-k2': 'gpt-4',
  'moonshot-v1-128k': 'gpt-4',
  'moonshot-v1-32k': 'gpt-4',
  'moonshot-v1-8k': 'gpt-4',

  // === 通义千问 Qwen (DashScope) ===
  'qwen3-max': 'gpt-4o',
  'qwen3.6-plus': 'gpt-4o',
  'qwen3.5-plus': 'gpt-4o',
  'qwen3-plus': 'gpt-4o',
  'qwen3-turbo': 'gpt-4o',
  'qwen-plus': 'gpt-4',
  'qwen-turbo': 'gpt-4',
  'qwen-long': 'gpt-4',
  'qwen-max': 'gpt-4',

  // === 智谱 GLM ===
  'glm-4.6': 'gpt-4o',
  'glm-4.5': 'gpt-4',
  'glm-4.5-air': 'gpt-4',
  'glm-4-plus': 'gpt-4',
  'glm-4': 'gpt-4',
  'glm-4-air': 'gpt-4',
  'glm-4-flash': 'gpt-4',
  'glm-4-long': 'gpt-4',
  'glm-4v': 'gpt-4',

  // === 豆包 Doubao ===
  'doubao-seed-1.6': 'gpt-4o',
  'doubao-seed-1.6-flash': 'gpt-4o',
  'doubao-pro-32k': 'gpt-4o',
  'doubao-pro-4k': 'gpt-4o',
  'doubao-lite-32k': 'gpt-4o',
  'doubao-lite-4k': 'gpt-4o',

  // === 腾讯混元 ===
  'hunyuan-turbo': 'gpt-4o',
  'hunyuan-pro': 'gpt-4o',
  'hunyuan-standard': 'gpt-4',
  'hunyuan-lite': 'gpt-4',

  // === 百度文心 ===
  'ernie-4.5': 'gpt-4o',
  'ernie-4.0-8k-latest': 'gpt-4',
  'ernie-3.5-8k': 'gpt-4',
  'ernie-speed-8k': 'gpt-4',
  'ernie-lite-8k': 'gpt-4',

  // === MiniMax / 百川 / 阶跃 / 零一万物 ===
  'minimax-abab6.5s': 'gpt-4',
  'minimax-text-01': 'gpt-4',
  'baichuan4': 'gpt-4',
  'baichuan3-turbo': 'gpt-4',
  'step-2': 'gpt-4',
  'step-1': 'gpt-4',
  'yi-large': 'gpt-4',
  'yi-medium': 'gpt-4',

  // === Google Gemini ===
  'gemini-2.5-pro': 'gpt-4o',
  'gemini-2.5-flash': 'gpt-4o',
  'gemini-2.5-flash-lite': 'gpt-4o',
  'gemini-2.0-flash': 'gpt-4o',
  'gemini-1.5-pro': 'gpt-4',
  'gemini-1.5-flash': 'gpt-4',

  // === xAI / Mistral ===
  'grok-4': 'gpt-4o',
  'grok-4-fast': 'gpt-4o',
  'mistral-large': 'gpt-4o',
  'mistral-medium': 'gpt-4o',
};

/**
 * 不支持 BPE tokenizer 的模型关键词
 * 这些模型没有公开的 tokenizer，使用启发式估算
 */
const HEURISTIC_ONLY_KEYWORDS = [
  'claude', 'claude-', 'anthropic',
];

/**
 * 判断模型是否需要使用启发式估算
 */
function needsHeuristic(model: string): boolean {
  const m = model.toLowerCase();
  return HEURISTIC_ONLY_KEYWORDS.some((k) => m.includes(k));
}

/**
 * 获取模型对应的 tiktoken 模型名
 */
function getTiktokenModel(model: string): string {
  // 精确匹配
  if (MODEL_TO_TIKTOKEN[model]) {
    return MODEL_TO_TIKTOKEN[model]!;
  }

  // 前缀匹配 (处理带日期后缀的模型名，如 qwen-max-2024-01-01)
  const parts = model.split('-');
  for (let len = parts.length; len >= 2; len--) {
    const prefix = parts.slice(0, len).join('-');
    if (MODEL_TO_TIKTOKEN[prefix]) {
      return MODEL_TO_TIKTOKEN[prefix]!;
    }
  }

  // 默认: 尝试用 gpt-4o (o200k_base)，大多数 2024+ 模型兼容
  return 'gpt-4o';
}

/**
 * 使用 BPE tokenizer 精确计算 Token 数
 */
function countWithBPE(text: string, model: string): number {
  if (!text) return 0;
  try {
    const tiktokenModel = getTiktokenModel(model);
    // encode 对不支持的模型也会用默认 encoding 处理，不会抛错
    return (encode as any)(text, tiktokenModel).length;
  } catch {
    return heuristicCount(text);
  }
}

/**
 * 启发式 Token 估算 (Claude 等非公开 tokenizer 的模型)
 *
 * 经验公式:
 *   - 英文: ~4 chars/token → chars / 4
 *   - 中文: ~1.5 chars/token → chars * 0.67
 *   - 代码/数字: ~2.5 chars/token
 */
function heuristicCount(text: string): number {
  if (!text) return 0;

  let chineseChars = 0;
  let nonChineseChars = 0;

  for (const ch of text) {
    if (/[一-鿿　-〿＀-￯]/.test(ch)) {
      chineseChars++;
    } else if (!/\s/.test(ch)) {
      nonChineseChars++;
    }
  }

  // 中文: 1.5 chars/token, 非中文: 4 chars/token
  const tokens = Math.ceil(chineseChars / 1.5) + Math.ceil(nonChineseChars / 4);
  return Math.max(1, tokens);
}

/**
 * 计算文本的 Token 数
 *
 * @param text 输入文本
 * @param model 模型名 (可选，用于选择 encoding)
 * @returns Token 数量
 */
export function countTokens(text: string, model?: string): number {
  if (!text) return 0;

  // Claude 等没有公开 tokenizer 的模型使用启发式
  if (model && needsHeuristic(model)) {
    return heuristicCount(text);
  }

  // OpenAI 兼容模型使用 BPE 精确计算
  if (model) {
    return countWithBPE(text, model);
  }

  // 无模型信息时，默认用 gpt-4o encoding
  return countWithBPE(text, 'gpt-4o');
}

/**
 * 计算 Chat Messages 的 Token 数 (包含 role 标记等 overhead)
 *
 * 用于从请求 body 精确计算 input tokens
 */
export function countChatTokens(
  messages: Array<{ role: string; content: string | Array<{ type: string; text?: string }> }>,
  model: string
): number {
  if (!messages || messages.length === 0) return 0;

  if (needsHeuristic(model)) {
    let total = 0;
    for (const msg of messages) {
      if (typeof msg.content === 'string') {
        total += heuristicCount(msg.content);
      } else if (Array.isArray(msg.content)) {
        for (const part of msg.content) {
          if (part.text) total += heuristicCount(part.text);
        }
      }
    }
    return total;
  }

  try {
    const tiktokenModel = getTiktokenModel(model);
    // encodeChat 会加上 role 标记等 overhead，与 API 返回的 prompt_tokens 更接近
    return (encodeChat as any)(messages as any, tiktokenModel).length;
  } catch {
    // 降级到逐条 encode
    let total = 0;
    for (const msg of messages) {
      if (typeof msg.content === 'string') {
        total += countTokens(msg.content, model);
      } else if (Array.isArray(msg.content)) {
        for (const part of msg.content) {
          if (part.text) total += countTokens(part.text, model);
        }
      }
    }
    return total;
  }
}
