/**
 * 共享模型定价数据
 *
 * 被 injected/pricing.ts 和 background/pricing-updater.ts 共同引用，
 * 消除双写维护风险。
 *
 * 定价更新日期: 2026-07
 */

export interface ModelPrice {
  input: number;
  output: number;
}

// ===== 国外模型 (USD per 1M tokens) =====
export const USD_MODELS: Record<string, ModelPrice> = {
  // OpenAI (2026 最新)
  'gpt-4.1-nano': { input: 0.10, output: 0.40 },
  'gpt-4o-mini': { input: 0.15, output: 0.60 },
  'gpt-5-mini': { input: 0.25, output: 2.00 },
  'gpt-4.1-mini': { input: 0.40, output: 1.60 },
  'o4-mini': { input: 1.10, output: 4.40 },
  'o3-mini': { input: 1.10, output: 4.40 },
  'gpt-5': { input: 1.25, output: 10.00 },
  'gpt-4.1': { input: 2.00, output: 8.00 },
  'o3': { input: 2.00, output: 8.00 },
  'gpt-4o': { input: 2.50, output: 10.00 },
  'gpt-4-turbo': { input: 5.00, output: 15.00 },
  'o1': { input: 15.00, output: 60.00 },
  'gpt-4': { input: 30.00, output: 60.00 },
  'gpt-3.5-turbo': { input: 0.50, output: 1.50 },
  // Anthropic (2026 最新)
  'claude-haiku-4.5': { input: 1.00, output: 5.00 },
  'claude-sonnet-5': { input: 2.00, output: 10.00 },
  'claude-sonnet-4.6': { input: 3.00, output: 15.00 },
  'claude-opus-4.8': { input: 5.00, output: 25.00 },
  'claude-opus-4.6': { input: 5.00, output: 25.00 },
  'claude-opus-4.1': { input: 15.00, output: 75.00 },
  'claude-fable-5': { input: 10.00, output: 50.00 },
  'claude-3-5-sonnet-20241022': { input: 3.00, output: 15.00 },
  'claude-3-5-haiku-20241022': { input: 0.80, output: 4.00 },
  'claude-3-haiku-20240307': { input: 0.25, output: 1.25 },
  // Google (2026 最新)
  'gemini-2.5-pro': { input: 1.25, output: 10.00 },
  'gemini-2.5-flash': { input: 0.30, output: 2.50 },
  'gemini-2.5-flash-lite': { input: 0.10, output: 0.40 },
  'gemini-2.0-flash': { input: 0.10, output: 0.40 },
  'gemini-1.5-pro': { input: 1.25, output: 5.00 },
  'gemini-1.5-flash': { input: 0.075, output: 0.30 },
  // Kimi (USD 定价)
  'kimi-k3': { input: 3.00, output: 15.00 },
  // xAI / Mistral
  'grok-4': { input: 3.00, output: 15.00 },
  'grok-4-fast': { input: 0.20, output: 0.50 },
  'grok-4-mini': { input: 0.15, output: 0.60 },
  'grok-3': { input: 3.00, output: 15.00 },
  'grok-3-mini': { input: 0.15, output: 0.60 },
  'mistral-large': { input: 2.00, output: 6.00 },
  'mistral-medium': { input: 0.40, output: 2.00 },
  'mistral-small': { input: 0.20, output: 0.60 },
  'codestral': { input: 1.00, output: 3.00 },
  // Perplexity
  'sonar-pro': { input: 5.00, output: 15.00 },
  'sonar': { input: 1.00, output: 1.00 },
  'sonar-reasoning': { input: 2.00, output: 8.00 },
};

// ===== 国内模型 (CNY per 1M tokens) =====
export const CNY_MODELS: Record<string, ModelPrice> = {
  // DeepSeek (2026 最新)
  'deepseek-v3.1': { input: 1.8, output: 6.8 },
  'deepseek-v3.2': { input: 2.0, output: 8.0 },
  'deepseek-r1': { input: 4.0, output: 15.8 },
  'deepseek-v3': { input: 2.0, output: 8.0 },
  'deepseek-chat': { input: 1.0, output: 2.0 },
  'deepseek-reasoner': { input: 4.0, output: 16.0 },
  // 通义千问 Qwen (2026 最新)
  'qwen3-max': { input: 20.0, output: 60.0 },
  'qwen3.6-plus': { input: 0.8, output: 2.0 },
  'qwen3.5-plus': { input: 0.8, output: 2.0 },
  'qwen3-plus': { input: 0.8, output: 2.0 },
  'qwen3-turbo': { input: 2.0, output: 6.0 },
  'qwen-plus': { input: 0.8, output: 2.0 },
  'qwen-turbo': { input: 2.0, output: 6.0 },
  'qwen-long': { input: 0.5, output: 2.0 },
  'qwen-max': { input: 20.0, output: 60.0 },
  // 智谱 GLM (2026 最新)
  'moe_5': { input: 0.8, output: 0.8 },
  'glm-4.6': { input: 1.0, output: 1.0 },
  'glm-4.5': { input: 0.8, output: 0.8 },
  'glm-4.5-air': { input: 0.5, output: 0.5 },
  'glm-4-plus': { input: 50.0, output: 50.0 },
  'glm-4': { input: 100.0, output: 100.0 },
  'glm-4-air': { input: 0.5, output: 0.5 },
  'glm-4-flash': { input: 0.0, output: 0.0 },
  'glm-4-long': { input: 1.0, output: 1.0 },
  // Kimi (Moonshot) — 2026 最新
  'kimi-k2.5': { input: 4.0, output: 21.0 },
  'kimi-k2.6': { input: 6.5, output: 27.0 },
  'kimi-k2': { input: 5.9, output: 5.9 },
  'moonshot-v1-128k': { input: 60.0, output: 60.0 },
  'moonshot-v1-32k': { input: 24.0, output: 24.0 },
  'moonshot-v1-8k': { input: 12.0, output: 12.0 },
  // 豆包 Doubao (火山引擎) — 2026 最新
  'doubao-seed-1.6': { input: 0.8, output: 0.8 },
  'doubao-seed-1.6-flash': { input: 0.15, output: 0.15 },
  'doubao-pro-32k': { input: 0.8, output: 2.0 },
  'doubao-pro-4k': { input: 0.8, output: 2.0 },
  'doubao-lite-32k': { input: 0.3, output: 0.6 },
  'doubao-lite-4k': { input: 0.3, output: 0.6 },
  // 腾讯混元
  'hunyuan-turbo': { input: 30.0, output: 100.0 },
  'hunyuan-pro': { input: 30.0, output: 100.0 },
  'hunyuan-standard': { input: 4.5, output: 5.0 },
  'hunyuan-lite': { input: 2.0, output: 6.5 },
  // 百度文心
  'ernie-4.5': { input: 12.0, output: 12.0 },
  'ernie-4.0-8k-latest': { input: 120.0, output: 120.0 },
  'ernie-3.5-8k': { input: 12.0, output: 12.0 },
  'ernie-speed-8k': { input: 4.0, output: 4.0 },
  'ernie-lite-8k': { input: 0.0, output: 0.0 },
  // MiniMax / 百川 / 阶跃 / 零一万物
  'minimax-abab6.5s': { input: 1.0, output: 1.0 },
  'minimax-text-01': { input: 1.0, output: 1.0 },
  'minimax-abab7': { input: 2.0, output: 8.0 },
  'baichuan4': { input: 100.0, output: 100.0 },
  'baichuan4-turbo': { input: 15.0, output: 15.0 },
  'baichuan3-turbo': { input: 12.0, output: 12.0 },
  'baichuan2-turbo': { input: 8.0, output: 8.0 },
  'step-2': { input: 100.0, output: 100.0 },
  'step-2-mini': { input: 1.0, output: 1.0 },
  'step-1': { input: 12.0, output: 12.0 },
  'yi-large': { input: 20.0, output: 20.0 },
  'yi-medium': { input: 2.5, output: 2.5 },
  'yi-large-turbo': { input: 12.0, output: 12.0 },
  'yi-vision': { input: 20.0, output: 20.0 },
};

// ===== 模型别名表 =====
export const MODEL_ALIASES: Record<string, string> = {
  'claude-sonnet-4': 'claude-sonnet-4.6',
  'claude-opus-4': 'claude-opus-4.8',
  'claude-4-sonnet': 'claude-sonnet-4.6',
  'claude-4-opus': 'claude-opus-4.8',
  'claude-sonnet': 'claude-sonnet-4.6',
  'claude-opus': 'claude-opus-4.8',
  'claude-haiku': 'claude-haiku-4.5',
  'gpt-4-turbo-preview': 'gpt-4-turbo',
  'gpt-4-vision': 'gpt-4o',
  'gpt-4.1-nano': 'gpt-4.1-nano',
  'gpt-5': 'gpt-5',
  'deepseek-v2': 'deepseek-chat',
  'deepseek-v2.5': 'deepseek-chat',
  'deepseek-v3': 'deepseek-v3.1',
  'qwen2': 'qwen-plus',
  'qwen2.5': 'qwen-plus',
  'qwen-max-latest': 'qwen3-max',
  'qwen-plus-latest': 'qwen3.6-plus',
  'qwen-turbo-latest': 'qwen3-turbo',
  'glm-4v': 'glm-4-plus',
  'glm-4v-plus': 'glm-4-plus',
  'glm-4.5-air': 'glm-4.5-air',
  'glm-4.6': 'glm-4.6',
  'abab6': 'minimax-abab6.5s',
  'abab6.5': 'minimax-abab6.5s',
  'abab7': 'minimax-abab7',
  'yi-34b': 'yi-large',
  'yi-6b': 'yi-medium',
  'yi-lightning': 'yi-large-turbo',
  'grok-3': 'grok-3',
  'grok': 'grok-4',
  'mistral': 'mistral-large',
  'mistral-small-latest': 'mistral-small',
  'mistral-large-latest': 'mistral-large',
  'codestral-latest': 'codestral',
  'sonar-pro': 'sonar-pro',
  'sonar-reasoning-pro': 'sonar-reasoning',
  'hunyuan-turbo-latest': 'hunyuan-turbo',
  'hunyuan-pro-latest': 'hunyuan-pro',
  'baichuan': 'baichuan4',
  'baichuan2': 'baichuan2-turbo',
  'ernie': 'ernie-4.5',
  'ernie-4.0': 'ernie-4.0-8k-latest',
  'doubao-pro': 'doubao-pro-32k',
  'doubao-lite': 'doubao-lite-32k',
  'doubao-seed': 'doubao-seed-1.6',
};
