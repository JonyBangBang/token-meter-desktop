import { describe, it, expect } from 'vitest';
import { sanitizeRequestBody, sanitizeResponseBody } from '../shared/sanitizer';

describe('sanitizeRequestBody', () => {
  it('should return empty string for falsy input', () => {
    expect(sanitizeRequestBody('')).toBe('');
  });

  it('should remove api_key from body', () => {
    const body = JSON.stringify({
      model: 'gpt-4o',
      messages: [{ role: 'user', content: 'hello' }],
      api_key: 'sk-secret-123',
    });
    const result = sanitizeRequestBody(body);
    expect(result).not.toContain('sk-secret-123');
    expect(result).toContain('gpt-4o');
    expect(result).toContain('hello');
  });

  it('should remove Authorization from headers', () => {
    const body = JSON.stringify({
      model: 'gpt-4o',
      headers: { Authorization: 'Bearer sk-abc', 'Content-Type': 'application/json' },
      messages: [],
    });
    const result = sanitizeRequestBody(body);
    expect(result).not.toContain('Bearer sk-abc');
    expect(result).toContain('application/json');
  });

  it('should remove X-API-Key from headers', () => {
    const body = JSON.stringify({
      headers: { 'X-API-Key': 'secret-key' },
    });
    const result = sanitizeRequestBody(body);
    expect(result).not.toContain('secret-key');
  });

  it('should handle non-JSON input gracefully', () => {
    expect(sanitizeRequestBody('plain text')).toBe('plain text');
    expect(sanitizeRequestBody('{invalid json')).toBe('{invalid json');
  });

  it('should preserve non-sensitive fields', () => {
    const body = JSON.stringify({
      model: 'deepseek-chat',
      messages: [{ role: 'user', content: '测试' }],
      temperature: 0.7,
    });
    const result = JSON.parse(sanitizeRequestBody(body));
    expect(result.model).toBe('deepseek-chat');
    expect(result.messages).toHaveLength(1);
    expect(result.temperature).toBe(0.7);
  });

  it('should redact access_token in nested objects', () => {
    const body = JSON.stringify({
      model: 'gpt-4o',
      credentials: { access_token: 'my-secret-token' },
    });
    const result = sanitizeRequestBody(body);
    expect(result).not.toContain('my-secret-token');
    expect(result).toContain('[REDACTED]');
  });

  it('should redact Bearer token in Authorization header value', () => {
    const body = JSON.stringify({
      headers: { Authorization: 'Bearer sk-very-long-secret-key-12345' },
    });
    const result = sanitizeRequestBody(body);
    expect(result).not.toContain('sk-very-long-secret-key-12345');
    expect(result).toContain('Bearer ...[REDACTED]');
  });
});

describe('sanitizeResponseBody', () => {
  it('should handle falsy input', () => {
    expect(sanitizeResponseBody('')).toBe('');
  });

  it('should strip message content from OpenAI response', () => {
    const body = JSON.stringify({
      model: 'gpt-4o',
      choices: [{
        message: { role: 'assistant', content: '这是一段很长的回复内容' },
      }],
    });
    const result = JSON.parse(sanitizeResponseBody(body));
    const content = result.choices[0].message.content;
    expect(content).not.toBe('这是一段很长的回复内容');
    expect(content).toContain('chars');
  });

  it('should strip delta content from streaming response', () => {
    const body = JSON.stringify({
      choices: [{
        delta: { content: 'streaming chunk text' },
      }],
    });
    const result = JSON.parse(sanitizeResponseBody(body));
    expect(result.choices[0].delta.content).not.toBe('streaming chunk text');
    expect(result.choices[0].delta.content).toContain('chars');
  });

  it('should strip messages array content', () => {
    const body = JSON.stringify({
      messages: [
        { role: 'user', content: '用户输入的敏感问题' },
        { role: 'assistant', content: 'AI 的回复内容' },
      ],
    });
    const result = JSON.parse(sanitizeResponseBody(body));
    expect(result.messages[0].content).not.toBe('用户输入的敏感问题');
    expect(result.messages[0].content).toContain('chars');
    expect(result.messages[1].role).toBe('assistant'); // role preserved
  });

  it('should handle non-JSON input gracefully', () => {
    expect(sanitizeResponseBody('plain text response')).toBe('plain text response');
  });

  it('should preserve model and usage fields', () => {
    const body = JSON.stringify({
      model: 'gpt-4o',
      usage: { prompt_tokens: 100, completion_tokens: 50 },
    });
    const result = JSON.parse(sanitizeResponseBody(body));
    expect(result.model).toBe('gpt-4o');
    expect(result.usage.prompt_tokens).toBe(100);
    expect(result.usage.completion_tokens).toBe(50);
  });
});
