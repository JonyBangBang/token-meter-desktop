/**
 * 从请求 body 中提取模型名
 *
 * 支持标准 model 字段以及各厂商特有的字段映射。
 * 覆盖: OpenAI / Anthropic / DeepSeek / 通义千问 / 智谱 / Kimi / 豆包 / 百度
 */

/**
 * 从请求 URL 推断平台和默认模型
 */
export function inferModelFromUrl(url: string): string | null {
  if (!url) return null;

  // 通义千问 Web
  if (/tongyi\.aliyun\.com|qianwen\.aliyun\.com|qianwen\.com/.test(url)) {
    return 'qwen3-plus'; // 默认使用 plus 定价
  }
  // 豆包 Web
  if (/doubao\.com|volces\.com/.test(url)) {
    return 'doubao-seed-1.6';
  }
  // Kimi Web
  if (/kimi\.moonshot\.cn/.test(url)) {
    return 'kimi-k2.6';
  }
  // 百度文心 Web
  if (/yiyan\.baidu\.com/.test(url)) {
    return 'ernie-4.5';
  }
  // 智谱 ChatGLM Web
  if (/chatglm\.cn/.test(url)) {
    return 'glm-4.6';
  }
  // DeepSeek Web
  if (/chat\.deepseek\.com/.test(url)) {
    return 'deepseek-chat';
  }
  // ChatGPT Web
  if (/chatgpt\.com/.test(url)) {
    return 'gpt-4o';
  }
  // Claude Web
  if (/claude\.ai/.test(url)) {
    return 'claude-sonnet-5';
  }

  return null;
}

export function extractModelFromRequest(requestBody: string): string | null {
  if (!requestBody) return null;
  try {
    const data = JSON.parse(requestBody);
    // 标准模型字段
    const model = data.model || data.model_type || data.modelName;
    if (model) return model;

    // Anthropic 格式
    if (data.model && typeof data.model === 'string') return data.model;

    // Kimi/K2: scenario 字段映射
    const scenario = data.scenario || data.message?.scenario || '';
    if (scenario.includes('K2D5')) return 'kimi-k2.5';
    if (scenario.includes('K26') || scenario.includes('K2D6')) return 'kimi-k2.6';
    if (scenario.includes('K3') || scenario.includes('K2D7')) return 'kimi-k3';
    if (scenario.includes('K2')) return 'kimi-k2';

    // 豆包 Web: agent_id 或 model 在 chat_extra 中
    const agentId = data.agent_id || data.chat_extra?.agent_id || '';
    if (agentId) return 'doubao-seed-1.6';

    // 通义千问 Web: model 可能在顶层或 nested
    const qwModel = data.chat_model || data.model_name;
    if (qwModel) return qwModel;

    // 百度文心 Web: model 在顶层
    const wyModel = data.model_name || data.bot_id;
    if (wyModel) return wyModel;

    return null;
  } catch {
    return null;
  }
}
