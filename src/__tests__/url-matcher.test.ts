import { describe, it, expect } from 'vitest';
import { isLLMApiRequest, isLLMHost } from '../shared/parsers/url-matcher';

describe('isLLMApiRequest', () => {
  it('should return false for empty URL', () => {
    expect(isLLMApiRequest('')).toBe(false);
  });

  it('should match OpenAI API', () => {
    expect(isLLMApiRequest('https://api.openai.com/v1/chat/completions')).toBe(true);
  });

  it('should match Anthropic API', () => {
    expect(isLLMApiRequest('https://api.anthropic.com/v1/messages')).toBe(true);
  });

  it('should match DeepSeek API', () => {
    expect(isLLMApiRequest('https://api.deepseek.com/v1/chat/completions')).toBe(true);
    expect(isLLMApiRequest('https://api.deepseek.com/api/v0/chat/completion')).toBe(true);
  });

  it('should match ChatGPT Web', () => {
    expect(isLLMApiRequest('https://chatgpt.com/backend-api/conversation')).toBe(true);
  });

  it('should match Claude Web', () => {
    expect(isLLMApiRequest('https://claude.ai/api/conversation')).toBe(true);
  });

  it('should match DashScope (Qwen)', () => {
    expect(isLLMApiRequest('https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation')).toBe(true);
  });

  it('should match ChatGLM Web', () => {
    expect(isLLMApiRequest('https://chatglm.cn/chatglm/backend-api/assistant/stream')).toBe(true);
  });

  it('should match Kimi gRPC-Web', () => {
    expect(isLLMApiRequest('https://kimi.moonshot.cn/apiv2/ChatService/Chat')).toBe(true);
  });

  it('should match 百度文心 千帆', () => {
    expect(isLLMApiRequest('https://aip.baidubce.com/rpc/2.0/ai_custom/v1/wenxinworkshop/chat/ernie-4.5')).toBe(true);
  });

  it('should match 腾讯混元', () => {
    expect(isLLMApiRequest('https://api.hunyuan.cloud.tencent.com/v1/hyllm/chat/completions')).toBe(true);
  });

  it('should match 豆包火山引擎', () => {
    expect(isLLMApiRequest('https://ark.cn-beijing.volces.com/api/v3/chat/completions')).toBe(true);
  });

  it('should match Cohere', () => {
    expect(isLLMApiRequest('https://api.cohere.ai/v2/chat')).toBe(true);
  });

  it('should match Google Gemini', () => {
    expect(isLLMApiRequest('https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent')).toBe(true);
  });

  it('should not match unrelated URLs', () => {
    expect(isLLMApiRequest('https://api.github.com/repos')).toBe(false);
    expect(isLLMApiRequest('https://www.google.com/')).toBe(false);
    expect(isLLMApiRequest('https://example.com/api/data')).toBe(false);
  });

  it('should match Qwen Web', () => {
    expect(isLLMApiRequest('https://www.qianwen.com/api/v2/chat')).toBe(true);
  });

  it('should match MiniMax', () => {
    expect(isLLMApiRequest('https://api.minimax.chat/v1/text/chatcompletion')).toBe(true);
  });

  // ===== 新增厂商 =====
  it('should match xAI Grok', () => {
    expect(isLLMApiRequest('https://api.x.ai/v1/chat/completions')).toBe(true);
  });

  it('should match Mistral', () => {
    expect(isLLMApiRequest('https://api.mistral.ai/v1/chat/completions')).toBe(true);
  });

  it('should match Perplexity', () => {
    expect(isLLMApiRequest('https://api.perplexity.ai/chat/completions')).toBe(true);
  });

  it('should match 零一万物', () => {
    expect(isLLMApiRequest('https://api.lingyiwanwu.com/v1/chat/completions')).toBe(true);
  });

  it('should match 百川', () => {
    expect(isLLMApiRequest('https://api.baichuan-ai.com/v1/chat/completions')).toBe(true);
  });

  // ===== Web 端平台 =====
  it('should match 通义千问 Web (tongyi)', () => {
    expect(isLLMApiRequest('https://tongyi.aliyun.com/tongyi/api/chat')).toBe(true);
  });

  it('should match 通义千问 Web (qianwen)', () => {
    expect(isLLMApiRequest('https://qianwen.aliyun.com/api/v2/chat')).toBe(true);
  });

  it('should match 豆包 Web', () => {
    expect(isLLMApiRequest('https://www.doubao.com/doubao/api/chat')).toBe(true);
  });

  it('should match 豆包 Web stream', () => {
    expect(isLLMApiRequest('https://www.doubao.com/api/doubao/stream')).toBe(true);
  });

  it('should match Kimi Web REST API', () => {
    expect(isLLMApiRequest('https://kimi.moonshot.cn/kimi/api/chat')).toBe(true);
  });

  it('should match 百度文心 Web', () => {
    expect(isLLMApiRequest('https://yiyan.baidu.com/eb/chat/completions')).toBe(true);
  });

  it('should match old Completions API', () => {
    expect(isLLMApiRequest('https://api.openai.com/v1/completions')).toBe(true);
  });
});

describe('isLLMHost', () => {
  it('should return false for empty hostname', () => {
    expect(isLLMHost('')).toBe(false);
  });

  it('should match LLM API domains', () => {
    expect(isLLMHost('api.openai.com')).toBe(true);
    expect(isLLMHost('api.anthropic.com')).toBe(true);
    expect(isLLMHost('api.deepseek.com')).toBe(true);
    expect(isLLMHost('dashscope.aliyuncs.com')).toBe(true);
    expect(isLLMHost('generativelanguage.googleapis.com')).toBe(true);
  });

  it('should match web platform domains', () => {
    expect(isLLMHost('chatgpt.com')).toBe(true);
    expect(isLLMHost('claude.ai')).toBe(true);
    expect(isLLMHost('chat.deepseek.com')).toBe(true);
    expect(isLLMHost('kimi.moonshot.cn')).toBe(true);
    expect(isLLMHost('www.doubao.com')).toBe(true);
    expect(isLLMHost('chatglm.cn')).toBe(true);
  });

  it('should not match unrelated domains', () => {
    expect(isLLMHost('www.github.com')).toBe(false);
    expect(isLLMHost('www.google.com')).toBe(false);
    expect(isLLMHost('www.baidu.com')).toBe(false); // 泛 baidu.com 不在白名单
    expect(isLLMHost('example.com')).toBe(false);
    expect(isLLMHost('api.github.com')).toBe(false);
  });

  it('should match subdomains of LLM roots', () => {
    expect(isLLMHost('a.b.openai.com')).toBe(true);
    expect(isLLMHost('foo.deepseek.com')).toBe(true);
  });

  it('should be case-insensitive', () => {
    expect(isLLMHost('API.OPENAI.COM')).toBe(true);
    expect(isLLMHost('Claude.AI')).toBe(true);
  });

  it('should not match lookalike suffixes', () => {
    expect(isLLMHost('notopenai.com')).toBe(false);
    expect(isLLMHost('openai.com.evil.com')).toBe(false);
  });
});
