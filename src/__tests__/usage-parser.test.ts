import { describe, it, expect } from 'vitest';
import { extractUsage } from '../shared/parsers/usage-parser';

describe('extractUsage', () => {
  it('should return null for null/undefined input', () => {
    expect(extractUsage(null)).toBeNull();
    expect(extractUsage(undefined)).toBeNull();
  });

  it('should parse OpenAI format (prompt_tokens/completion_tokens)', () => {
    const data = {
      model: 'gpt-4o',
      usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 },
    };
    const result = extractUsage(data);
    expect(result).not.toBeNull();
    expect(result!.model).toBe('gpt-4o');
    expect(result!.inputTokens).toBe(100);
    expect(result!.outputTokens).toBe(50);
    expect(result!.totalTokens).toBe(150);
    expect(result!.source).toBe('api');
  });

  it('should parse Anthropic format (input_tokens/output_tokens)', () => {
    const data = {
      model: 'claude-sonnet-5',
      usage: { input_tokens: 200, output_tokens: 80 },
    };
    const result = extractUsage(data);
    expect(result).not.toBeNull();
    expect(result!.model).toBe('claude-sonnet-5');
    expect(result!.inputTokens).toBe(200);
    expect(result!.outputTokens).toBe(80);
  });

  it('should parse DashScope camelCase format', () => {
    const data = {
      model: 'qwen3-plus',
      usage: { inputTokens: 300, outputTokens: 120, totalTokens: 420 },
    };
    const result = extractUsage(data);
    expect(result).not.toBeNull();
    expect(result!.inputTokens).toBe(300);
    expect(result!.outputTokens).toBe(120);
  });

  it('should parse ChatGPT Web nested message.usage', () => {
    const data = {
      model: 'gpt-4o',
      message: {
        id: 'msg-1',
        usage: { prompt_tokens: 150, completion_tokens: 20, total_tokens: 170 },
      },
    };
    const result = extractUsage(data);
    expect(result).not.toBeNull();
    expect(result!.inputTokens).toBe(150);
    expect(result!.outputTokens).toBe(20);
    expect(result!.totalTokens).toBe(170);
  });

  it('should parse DashScope nested output.usage', () => {
    const data = {
      output: {
        text: 'hello',
        usage: { input_tokens: 50, output_tokens: 30 },
      },
      model: 'qwen-max',
    };
    const result = extractUsage(data);
    expect(result).not.toBeNull();
    expect(result!.inputTokens).toBe(50);
    expect(result!.outputTokens).toBe(30);
  });

  it('should parse Qwen Web SSE extra_info format', () => {
    const data = {
      extra_info: {
        chat_odps: {
          total_usage: { prompt_tokens: 80, completion_tokens: 40 },
          model_info: { model: 'qwen3-max' },
        },
      },
    };
    const result = extractUsage(data);
    expect(result).not.toBeNull();
    expect(result!.model).toBe('qwen3-max');
    expect(result!.inputTokens).toBe(80);
    expect(result!.outputTokens).toBe(40);
  });

  it('should parse Qwen Web SSE data.data.extra_info format', () => {
    const data = {
      data: {
        extra_info: {
          chat_odps: {
            total_usage: { prompt_tokens: 60, completion_tokens: 30 },
            model_info: { model: 'qwen3-plus' },
          },
        },
      },
    };
    const result = extractUsage(data);
    expect(result).not.toBeNull();
    expect(result!.model).toBe('qwen3-plus');
  });

  it('should handle DeepSeek Web model_type=default', () => {
    const data = {
      model_type: 'default',
      usage: { prompt_tokens: 10, completion_tokens: 20 },
    };
    const result = extractUsage(data);
    expect(result).not.toBeNull();
    expect(result!.model).toBe('deepseek-chat');
  });

  it('should fallback to generic usage object', () => {
    const data = {
      usage: { prompt_tokens: 5, completion_tokens: 5 },
    };
    const result = extractUsage(data);
    expect(result).not.toBeNull();
    expect(result!.inputTokens).toBe(5);
    expect(result!.outputTokens).toBe(5);
  });

  it('should return null when no usage found', () => {
    const data = {
      model: 'gpt-4o',
      choices: [{ message: { content: 'hi' } }],
    };
    expect(extractUsage(data)).toBeNull();
  });

  it('should handle zero tokens usage', () => {
    const data = {
      model: 'gpt-4o',
      usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
    };
    const result = extractUsage(data);
    expect(result).not.toBeNull();
    expect(result!.inputTokens).toBe(0);
    expect(result!.outputTokens).toBe(0);
  });

  it('should include cost estimation', () => {
    const data = {
      model: 'gpt-4o',
      usage: { prompt_tokens: 1000000, completion_tokens: 1000000 },
    };
    const result = extractUsage(data);
    expect(result).not.toBeNull();
    expect(result!.cost).not.toBeNull();
    expect(result!.cost!.usd).toBeGreaterThan(0);
  });

  // ===== 新增厂商格式测试 =====

  it('should parse Cohere v2 format (billed_units)', () => {
    const data = {
      response_id: 'resp-grok-123',
      usage: {
        billed_units: { input_tokens: 200, output_tokens: 150 },
      },
    };
    const result = extractUsage(data);
    expect(result).not.toBeNull();
    expect(result!.inputTokens).toBe(200);
    expect(result!.outputTokens).toBe(150);
  });

  it('should parse Cohere v2 format (tokens)', () => {
    const data = {
      model: 'command-r-plus',
      usage: {
        tokens: { input_tokens: 180, output_tokens: 120 },
      },
    };
    const result = extractUsage(data);
    expect(result).not.toBeNull();
    expect(result!.model).toBe('command-r-plus');
    expect(result!.inputTokens).toBe(180);
    expect(result!.outputTokens).toBe(120);
  });

  it('should parse Google Gemini format (usageMetadata)', () => {
    const data = {
      model: 'gemini-2.5-pro',
      usageMetadata: {
        promptTokenCount: 300,
        candidatesTokenCount: 200,
        totalTokenCount: 500,
      },
    };
    const result = extractUsage(data);
    expect(result).not.toBeNull();
    expect(result!.inputTokens).toBe(300);
    expect(result!.outputTokens).toBe(200);
  });

  it('should parse 百度文心 nested result.usage', () => {
    const data = {
      result: {
        model: 'ernie-4.5',
        usage: { prompt_tokens: 80, completion_tokens: 40 },
      },
    };
    const result = extractUsage(data);
    expect(result).not.toBeNull();
    expect(result!.model).toBe('ernie-4.5');
    expect(result!.inputTokens).toBe(80);
    expect(result!.outputTokens).toBe(40);
  });

  it('should parse 豆包 Web SSE usage with camelCase keys', () => {
    const data = {
      model: 'doubao-seed-1.6',
      usage: { promptTokens: 50, completionTokens: 30 },
    };
    const result = extractUsage(data);
    expect(result).not.toBeNull();
    expect(result!.inputTokens).toBe(50);
    expect(result!.outputTokens).toBe(30);
  });

  it('should parse Perplexity OpenAI-compatible format', () => {
    const data = {
      model: 'sonar-pro',
      usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 },
    };
    const result = extractUsage(data);
    expect(result).not.toBeNull();
    expect(result!.model).toBe('sonar-pro');
    expect(result!.inputTokens).toBe(100);
    expect(result!.outputTokens).toBe(50);
  });
});
