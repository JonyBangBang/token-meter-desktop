/**
 * LLM API URL 路由匹配
 *
 * 根据请求 URL 判断是否为 LLM API 请求。
 * 覆盖 30+ 厂商/平台的 API 端点。
 *
 * 匹配策略:
 *   1. 厂商 API 精确匹配 (高优先级)
 *   2. Web 端平台匹配 (中等优先级)
 *   3. 通用 LLM API 兜底模式 (低优先级)
 */

export const LLM_URL_PATTERNS: RegExp[] = [
  // ===== 厂商 API 精确匹配 =====
  /\/v1\/chat\/completions/,              // OpenAI / DeepSeek / Kimi / 智谱 / 豆包 / xAI / Mistral / 百川 / 零一万物 (OpenAI 兼容)
  /\/v1\/messages/,                       // Anthropic Messages API
  /\/api\/v1\/services\/aigc\/text-generation\/generation/,  // 通义千问 DashScope
  /\/rpc\/2\.0\/ai_custom\/v1\/wenxinworkshop\/chat\//,     // 百度文心 千帆
  /\/v1\/hyllm\/chat\/completions/,       // 腾讯混元
  /\/api\/v3\/chat\/completions/,         // 豆包 (火山引擎 Ark)
  /\/v2\/chat/,                           // Cohere v2 Chat API
  /\/v1\/text\/chatcompletion/,           // MiniMax 文本生成
  /\/text\/chatcompletion/,               // MiniMax (无版本号)
  /\/v1beta\/models/,                     // Google Gemini API (generateContent)
  /\/generateContent/,                    // Google Gemini (短路径)
  /\/v1\/completions/,                    // 旧版 OpenAI / 部分厂商 Completions API

  // ===== Web 端平台匹配 =====
  // ChatGPT Web
  /\/backend-api\/conversation/,          // ChatGPT Web (chatgpt.com)
  // Claude Web
  /\/api\/conversation/,                  // Claude Web (claude.ai)
  // DeepSeek Web
  /\/api\/v0\/chat\/completion/,          // DeepSeek Web (chat.deepseek.com)
  // 通义千问 Web
  /\/api\/v2\/chat/,                      // 通义千问 Web (qianwen.aliyun.com / tongyi.aliyun.com)
  /\/tongyi\/api\/chat/,                  // 通义千问 Web 新版
  /\/qianwen\/api\//,                     // 通义千问 Web 通用
  // 智谱 ChatGLM Web
  /\/chatglm\/backend-api\/assistant\/stream/,  // 智谱 ChatGLM Web (chatglm.cn)
  /\/backend-api\/assistant\/stream/,      // ChatGLM Web (通用路径)
  // 豆包 Web
  /\/doubao\/api\/chat/,                  // 豆包 Web (doubao.com)
  /\/api\/doubao\/stream/,                // 豆包 Web 流式
  // Kimi Web
  /\/apiv2\//,                            // Kimi gRPC-Web API (kimi.moonshot.cn)
  /\/ChatService\/Chat/,                  // Kimi ChatService
  /\/kimi\/api\//,                        // Kimi Web REST API
  // 百度文心 Web
  /\/eb\/chat\/completions/,              // 百度文心一言 Web (yiyan.baidu.com)

  // ===== 通用 LLM API 兜底 (低优先级, 宽泛匹配) =====
  /\/api\/chat\/completions/,             // 通用 /api 前缀 (DeepSeek Web 等)
  /\/chat\/completions/,                  // 最宽泛匹配 (Perplexity 等)
  /\/api\/chat\/stream/,                  // 流式 Web API 通用
  /\/chat\/completion/,                   // 单数形式 (DeepSeek 旧版等)
  /\/api\/generate/,                      // 通用生成 API
  /\/completions/,                        // 极简路径 (部分自部署模型)

  // ===== gRPC-Web / Connect 协议 =====
  /\/connect\+json/,                      // Connect 协议 (content-type 特征)
];

export function isLLMApiRequest(url: string): boolean {
  if (!url) return false;
  return LLM_URL_PATTERNS.some((p) => p.test(url));
}

// ===== HTTPS MITM 域名白名单 =====
//
// CONNECT 阶段只有域名信息（无路径），故需按主机名判断是否解密。
// 仅对明确的 AI 模型服务域名解密，其余（银行/邮箱等）一律直通，降低安全风险。

export const LLM_HOST_PATTERNS: RegExp[] = [
  // OpenAI / Anthropic
  /(^|\.)openai\.com$/, /(^|\.)chatgpt\.com$/, /(^|\.)oaistatic\.com$/, /(^|\.)oaiusercontent\.com$/,
  /(^|\.)anthropic\.com$/, /(^|\.)claude\.ai$/,
  // DeepSeek
  /(^|\.)deepseek\.com$/,
  // Kimi / Moonshot
  /(^|\.)moonshot\.cn$/, /(^|\.)kimi\.com$/,
  // 通义千问 / DashScope
  /(^|\.)aliyuncs\.com$/, /(^|\.)dashscope\.aliyuncs\.com$/, /(^|\.)tongyi\.com$/,
  /(^|\.)qianwen\.com$/, /(^|\.)qianwen\.aliyun\.com$/,
  // 智谱 GLM
  /(^|\.)bigmodel\.cn$/, /(^|\.)zhipuai\.cn$/, /(^|\.)chatglm\.cn$/,
  // 豆包 / 火山引擎
  /(^|\.)volces\.com$/, /(^|\.)volcengine\.com$/, /(^|\.)doubao\.com$/,
  // 百度文心
  /(^|\.)baidubce\.com$/, /(^|\.)yiyan\.baidu\.com$/,
  // xAI / Mistral / Cohere / Perplexity
  /(^|\.)x\.ai$/, /(^|\.)xai\.com$/, /(^|\.)mistral\.ai$/,
  /(^|\.)cohere\.ai$/, /(^|\.)cohere\.com$/, /(^|\.)perplexity\.ai$/,
  // MiniMax / 零一万物 / 百川
  /(^|\.)minimax\.chat$/, /(^|\.)minimaxi\.com$/, /(^|\.)lingyiwanwu\.com$/,
  /(^|\.)baichuan-ai\.com$/,
  // Google Gemini
  /(^|\.)generativelanguage\.googleapis\.com$/, /(^|\.)googleapis\.com$/,
  // 腾讯混元
  /(^|\.)hunyuan\.tencent\.com$/, /(^|\.)tencentcloudapi\.com$/,
];

export function isLLMHost(hostname: string): boolean {
  if (!hostname) return false;
  const h = hostname.toLowerCase();
  return LLM_HOST_PATTERNS.some((p) => p.test(h));
}
