/**
 * 请求/响应数据脱敏处理
 *
 * 移除 API Key、消息内容等敏感信息，防止泄露。
 * 所有被拦截的请求体和响应体在日志输出或本地处理前都应经过脱敏。
 */

const SENSITIVE_KEYS = [
  'api_key', 'apiKey', 'key', 'token', 'secret', 'password',
  'auth', 'access_token', 'accessToken', 'bearer',
  'apikey', 'x-api-key', 'x-api-token',
];
const SENSITIVE_HEADERS = [
  'Authorization', 'authorization', 'X-API-Key', 'x-api-key',
  'X-Api-Token', 'x-api-token', 'Cookie', 'cookie',
  'Set-Cookie', 'set-cookie',
];

/** 从请求 body 中移除敏感字段 (API Key, token 等) */
export function sanitizeRequestBody(body: string): string {
  if (!body) return body;
  try {
    const data = JSON.parse(body);
    stripSensitiveFields(data);
    return JSON.stringify(data);
  } catch {
    return body;
  }
}

/** 从流式响应 chunk 或完整响应中移除消息内容 */
export function sanitizeResponseBody(body: string): string {
  if (!body) return body;
  try {
    const data = JSON.parse(body);
    stripMessageContent(data);
    return JSON.stringify(data);
  } catch {
    return body;
  }
}

/**
 * 递归移除敏感字段 (API key, token, secret 等)
 * 深度遍历对象，对所有层级进行脱敏。
 */
function stripSensitiveFields(obj: any): void {
  if (!obj || typeof obj !== 'object') return;

  if (Array.isArray(obj)) {
    for (const item of obj) stripSensitiveFields(item);
    return;
  }

  for (const key of Object.keys(obj)) {
    const lowerKey = key.toLowerCase();
    // 先检查是否为认证 header (需要保留值前缀做脱敏)
    if (SENSITIVE_HEADERS.includes(key) && typeof obj[key] === 'string') {
      if (obj[key].startsWith('Bearer ') || obj[key].startsWith('sk-') || obj[key].length > 20) {
        obj[key] = 'Bearer ...[REDACTED]';
        continue;
      }
    }
    // 检查是否为敏感字段名 (精确匹配或后缀匹配)
    if (SENSITIVE_KEYS.some((k) => lowerKey === k || lowerKey.endsWith('_' + k) || lowerKey.endsWith('-' + k))) {
      obj[key] = '[REDACTED]';
      continue;
    }
    // 递归
    stripSensitiveFields(obj[key]);
  }
}

/**
 * 移除消息内容 (保留结构但清空文本),
 * 用于脱敏响应数据，确保不记录用户的实际对话内容。
 */
function stripMessageContent(obj: any): void {
  if (!obj || typeof obj !== 'object') return;

  if (Array.isArray(obj)) {
    for (const item of obj) stripMessageContent(item);
    return;
  }

  for (const key of Object.keys(obj)) {
    // 清空消息文本内容
    if ((key === 'content' || key === 'text') && typeof obj[key] === 'string') {
      if (obj[key].length > 0) {
        obj[key] = `[${obj[key].length} chars]`;
      }
      continue;
    }
    // 清空 messages 数组中的内容
    if (key === 'messages' && Array.isArray(obj[key])) {
      for (const msg of obj[key]) {
        if (msg && typeof msg === 'object') {
          if (msg.content && typeof msg.content === 'string') {
            msg.content = `[${msg.content.length} chars]`;
          }
          // 保留 role, name 等非敏感字段
        }
      }
      continue;
    }
    // 清空 delta 中的文本 (流式)
    if (key === 'delta' && obj[key] && typeof obj[key] === 'object') {
      if (obj[key].content && typeof obj[key].content === 'string') {
        obj[key].content = `[${obj[key].content.length} chars]`;
      }
      continue;
    }
    // 递归
    stripMessageContent(obj[key]);
  }
}
