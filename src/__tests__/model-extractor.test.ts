import { describe, it, expect } from 'vitest';
import { extractModelFromRequest, inferModelFromUrl } from '../shared/parsers/model-extractor';

describe('inferModelFromUrl', () => {
  it('should return null for empty URL', () => {
    expect(inferModelFromUrl('')).toBeNull();
  });

  it('should infer 通义千问 Web model', () => {
    expect(inferModelFromUrl('https://tongyi.aliyun.com/tongyi/api/chat')).toBe('qwen3-plus');
    expect(inferModelFromUrl('https://qianwen.aliyun.com/api/v2/chat')).toBe('qwen3-plus');
  });

  it('should infer 豆包 Web model', () => {
    expect(inferModelFromUrl('https://www.doubao.com/doubao/api/chat')).toBe('doubao-seed-1.6');
  });

  it('should infer Kimi Web model', () => {
    expect(inferModelFromUrl('https://kimi.moonshot.cn/apiv2/ChatService/Chat')).toBe('kimi-k2.6');
  });

  it('should infer 百度文心 Web model', () => {
    expect(inferModelFromUrl('https://yiyan.baidu.com/eb/chat/completions')).toBe('ernie-4.5');
  });

  it('should infer 智谱 ChatGLM Web model', () => {
    expect(inferModelFromUrl('https://chatglm.cn/chatglm/backend-api/assistant/stream')).toBe('glm-4.6');
  });

  it('should infer DeepSeek Web model', () => {
    expect(inferModelFromUrl('https://chat.deepseek.com/api/v0/chat/completion')).toBe('deepseek-chat');
  });

  it('should infer ChatGPT Web model', () => {
    expect(inferModelFromUrl('https://chatgpt.com/backend-api/conversation')).toBe('gpt-4o');
  });

  it('should infer Claude Web model', () => {
    expect(inferModelFromUrl('https://claude.ai/api/conversation')).toBe('claude-sonnet-5');
  });

  it('should return null for unknown domain', () => {
    expect(inferModelFromUrl('https://example.com/api/chat')).toBeNull();
  });
});

describe('extractModelFromRequest', () => {
  it('should return null for empty input', () => {
    expect(extractModelFromRequest('')).toBeNull();
  });

  it('should extract from model field', () => {
    const body = JSON.stringify({ model: 'gpt-4o', messages: [] });
    expect(extractModelFromRequest(body)).toBe('gpt-4o');
  });

  it('should extract from model_type field', () => {
    const body = JSON.stringify({ model_type: 'deepseek-chat' });
    expect(extractModelFromRequest(body)).toBe('deepseek-chat');
  });

  it('should extract from modelName field', () => {
    const body = JSON.stringify({ modelName: 'claude-sonnet-5' });
    expect(extractModelFromRequest(body)).toBe('claude-sonnet-5');
  });

  it('should map Kimi scenario K2D5 → kimi-k2.5', () => {
    const body = JSON.stringify({ scenario: 'K2D5-chat' });
    expect(extractModelFromRequest(body)).toBe('kimi-k2.5');
  });

  it('should map Kimi scenario K26 → kimi-k2.6', () => {
    const body = JSON.stringify({ scenario: 'K26-default' });
    expect(extractModelFromRequest(body)).toBe('kimi-k2.6');
  });

  it('should map Kimi scenario K3 → kimi-k3', () => {
    const body = JSON.stringify({ scenario: 'K3-chat' });
    expect(extractModelFromRequest(body)).toBe('kimi-k3');
  });

  it('should map Kimi scenario K2 → kimi-k2', () => {
    const body = JSON.stringify({ scenario: 'K2-default' });
    expect(extractModelFromRequest(body)).toBe('kimi-k2');
  });

  it('should return null for non-Kimi scenario without model', () => {
    const body = JSON.stringify({ scenario: 'other', messages: [] });
    // no model field and scenario doesn't start with K
    expect(extractModelFromRequest(body)).toBeNull();
  });

  it('should handle malformed JSON gracefully', () => {
    expect(extractModelFromRequest('{invalid')).toBeNull();
  });
});
