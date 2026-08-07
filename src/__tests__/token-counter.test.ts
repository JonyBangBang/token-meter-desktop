import { describe, it, expect } from 'vitest';
import { countTokens, countChatTokens } from '../shared/token-counter';

describe('countTokens', () => {
  // === Basic cases ===
  it('should return 0 for empty string', () => {
    expect(countTokens('')).toBe(0);
    expect(countTokens('', 'gpt-4o')).toBe(0);
  });

  it('should count tokens for simple English text', () => {
    const tokens = countTokens('Hello world', 'gpt-4o');
    expect(tokens).toBeGreaterThan(0);
    expect(tokens).toBeLessThan(5); // "Hello world" ≈ 2-3 tokens
  });

  it('should count tokens for Chinese text', () => {
    const tokens = countTokens('你好世界', 'gpt-4o');
    expect(tokens).toBeGreaterThan(0);
  });

  it('should count tokens for code snippet', () => {
    const tokens = countTokens('function hello() { return 42; }', 'gpt-4o');
    expect(tokens).toBeGreaterThan(0);
  });

  // === Model-specific encoding ===
  it('should use o200k_base for GPT-4o', () => {
    const tokens = countTokens('Hello world', 'gpt-4o');
    expect(tokens).toBeGreaterThan(0);
  });

  it('should use cl100k_base for GPT-4', () => {
    const tokens = countTokens('Hello world', 'gpt-4');
    expect(tokens).toBeGreaterThan(0);
  });

  it('should use gpt-4o encoding for GPT-5', () => {
    const tokens = countTokens('test text', 'gpt-5');
    expect(tokens).toBeGreaterThan(0);
  });

  it('should use gpt-4o encoding for o3/o4 models', () => {
    const o3Tokens = countTokens('test', 'o3-mini');
    const o4Tokens = countTokens('test', 'o4-mini');
    expect(o3Tokens).toBeGreaterThan(0);
    expect(o4Tokens).toBeGreaterThan(0);
  });

  // === DeepSeek models ===
  it('should count DeepSeek tokens with compatible encoding', () => {
    const tokens = countTokens('Hello world', 'deepseek-chat');
    expect(tokens).toBeGreaterThan(0);
  });

  it('should count deepseek-v3.1 tokens', () => {
    const tokens = countTokens('test text', 'deepseek-v3.1');
    expect(tokens).toBeGreaterThan(0);
  });

  it('should count deepseek-reasoner tokens', () => {
    const tokens = countTokens('test', 'deepseek-reasoner');
    expect(tokens).toBeGreaterThan(0);
  });

  // === Qwen models ===
  it('should count Qwen tokens with compatible encoding', () => {
    const tokens = countTokens('Hello world', 'qwen3-plus');
    expect(tokens).toBeGreaterThan(0);
  });

  it('should count qwen-max tokens', () => {
    const tokens = countTokens('test', 'qwen-max');
    expect(tokens).toBeGreaterThan(0);
  });

  // === Kimi models ===
  it('should count Kimi tokens', () => {
    const tokens = countTokens('Hello world', 'kimi-k2.6');
    expect(tokens).toBeGreaterThan(0);
  });

  it('should count kimi-k3 tokens', () => {
    const tokens = countTokens('test', 'kimi-k3');
    expect(tokens).toBeGreaterThan(0);
  });

  // === 豆包 models ===
  it('should count Doubao tokens', () => {
    const tokens = countTokens('Hello world', 'doubao-seed-1.6');
    expect(tokens).toBeGreaterThan(0);
  });

  // === 百度文心 models ===
  it('should count ERNIE tokens', () => {
    const tokens = countTokens('Hello world', 'ernie-4.5');
    expect(tokens).toBeGreaterThan(0);
  });

  // === 腾讯混元 models ===
  it('should count Hunyuan tokens', () => {
    const tokens = countTokens('test text', 'hunyuan-turbo');
    expect(tokens).toBeGreaterThan(0);
  });

  // === xAI / Mistral ===
  it('should count Grok tokens', () => {
    const tokens = countTokens('Hello world', 'grok-4');
    expect(tokens).toBeGreaterThan(0);
  });

  it('should count Mistral tokens', () => {
    const tokens = countTokens('test', 'mistral-large');
    expect(tokens).toBeGreaterThan(0);
  });

  // === Google Gemini ===
  it('should count Gemini tokens', () => {
    const tokens = countTokens('Hello world', 'gemini-2.5-pro');
    expect(tokens).toBeGreaterThan(0);
  });

  // === Claude heuristic ===
  it('should use heuristic for Claude models', () => {
    const tokens = countTokens('Hello world', 'claude-sonnet-5');
    expect(tokens).toBeGreaterThan(0);
    // Heuristic should return a reasonable value
    // "Hello world" = 11 chars, 11/4 ≈ 3 tokens
    expect(tokens).toBeLessThanOrEqual(5);
  });

  it('should handle Chinese with Claude heuristic', () => {
    const tokens = countTokens('你好世界测试文本', 'claude-opus-4.8');
    expect(tokens).toBeGreaterThan(0);
    // "你好世界测试文本" = 8 chars, 8/1.5 ≈ 6 tokens
    expect(tokens).toBeLessThanOrEqual(10);
  });

  it('should handle mixed Chinese/English with heuristic', () => {
    const tokens = countTokens('你好 world 测试 test', 'claude-haiku-4.5');
    expect(tokens).toBeGreaterThan(0);
  });

  // === Prefix matching ===
  it('should match versioned model by prefix', () => {
    const tokens = countTokens('test', 'gpt-4o-2024-08-06');
    expect(tokens).toBeGreaterThan(0);
  });

  it('should match qwen-max with date suffix', () => {
    const tokens = countTokens('test', 'qwen-max-2024-12-01');
    expect(tokens).toBeGreaterThan(0);
  });

  // === Unknown model fallback ===
  it('should use default encoding for unknown model', () => {
    const tokens = countTokens('Hello world', 'some-unknown-model-v1');
    expect(tokens).toBeGreaterThan(0);
  });

  it('should use gpt-4o encoding when no model provided', () => {
    const tokens = countTokens('Hello world');
    expect(tokens).toBeGreaterThan(0);
  });

  // === Edge cases ===
  it('should handle non-ASCII characters', () => {
    const tokens = countTokens('😀🎉💯', 'gpt-4o');
    expect(tokens).toBeGreaterThan(0);
  });

  it('should handle very long text', () => {
    const longText = 'Hello world. '.repeat(1000);
    const tokens = countTokens(longText, 'gpt-4o');
    expect(tokens).toBeGreaterThan(1000);
    expect(tokens).toBeLessThan(5000); // ~2500 for "Hello world. "
  });

  it('should handle mixed content (code, text, symbols)', () => {
    const mixed = 'function test() {\n  console.log("你好");\n  return x + y;\n}';
    const tokens = countTokens(mixed, 'gpt-4o');
    expect(tokens).toBeGreaterThan(10);
  });

  it('should produce consistent results for same input', () => {
    const text = 'The quick brown fox jumps over the lazy dog';
    const t1 = countTokens(text, 'gpt-4o');
    const t2 = countTokens(text, 'gpt-4o');
    expect(t1).toBe(t2);
  });
});

describe('countChatTokens', () => {
  it('should return 0 for empty messages array', () => {
    expect(countChatTokens([], 'gpt-4o')).toBe(0);
  });

  it('should count tokens for chat messages with BPE', () => {
    const messages = [
      { role: 'user', content: 'Hello, how are you?' },
      { role: 'assistant', content: 'I am fine, thank you!' },
    ];
    const tokens = countChatTokens(messages, 'gpt-4o');
    expect(tokens).toBeGreaterThan(10); // messages + content + role overhead
  });

  it('should count tokens for multi-modal content array', () => {
    const messages = [
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Describe this image' },
        ],
      },
    ];
    const tokens = countChatTokens(messages, 'gpt-4o');
    expect(tokens).toBeGreaterThan(0);
  });

  it('should use heuristic for Claude chat messages', () => {
    const messages = [
      { role: 'user', content: 'Hello world' },
    ];
    const tokens = countChatTokens(messages, 'claude-sonnet-5');
    expect(tokens).toBeGreaterThan(0);
  });

  it('should handle DeepSeek chat messages', () => {
    const messages = [
      { role: 'system', content: 'You are a helpful assistant.' },
      { role: 'user', content: '什么是人工智能？' },
    ];
    const tokens = countChatTokens(messages, 'deepseek-chat');
    expect(tokens).toBeGreaterThan(15);
  });

  it('should handle very long conversation', () => {
    const messages = [];
    for (let i = 0; i < 10; i++) {
      messages.push({ role: 'user', content: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. '.repeat(5) });
      messages.push({ role: 'assistant', content: 'Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. '.repeat(3) });
    }
    const tokens = countChatTokens(messages, 'gpt-4o');
    expect(tokens).toBeGreaterThan(500);
  });

  it('should be monotonically increasing with message count', () => {
    const single = [{ role: 'user', content: 'Hello' }];
    const multi = [
      { role: 'user', content: 'Hello' },
      { role: 'assistant', content: 'Hi there' },
    ];
    const singleTokens = countChatTokens(single, 'gpt-4o');
    const multiTokens = countChatTokens(multi, 'gpt-4o');
    expect(multiTokens).toBeGreaterThan(singleTokens);
  });
});
