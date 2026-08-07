import { describe, it, expect } from 'vitest';
import {
  estimateCost,
  findBestModelMatch,
  levenshteinDistance,
  PRICING_USD,
  PRICING_CNY,
  MODEL_ALIASES,
} from '../shared/pricing';

describe('levenshteinDistance', () => {
  it('should return 0 for identical strings', () => {
    expect(levenshteinDistance('gpt-4o', 'gpt-4o')).toBe(0);
  });

  it('should return correct distance for similar strings', () => {
    expect(levenshteinDistance('gpt-4o', 'gpt-4')).toBe(1);
    expect(levenshteinDistance('gpt-4o', 'gpt-4o-mini')).toBe(5);
  });

  it('should handle empty strings', () => {
    expect(levenshteinDistance('', 'abc')).toBe(3);
    expect(levenshteinDistance('abc', '')).toBe(3);
    expect(levenshteinDistance('', '')).toBe(0);
  });
});

describe('findBestModelMatch', () => {
  it('should match via alias table', () => {
    expect(findBestModelMatch('claude-sonnet-4')).toBe('claude-sonnet-4.6');
    expect(findBestModelMatch('gpt-4-turbo-preview')).toBe('gpt-4-turbo');
    expect(findBestModelMatch('deepseek-v2')).toBe('deepseek-chat');
  });

  it('should match via Levenshtein distance (≤ 2 edits)', () => {
    expect(findBestModelMatch('gpt-4o-min')).toBe('gpt-4o-mini'); // 1 edit
    expect(findBestModelMatch('calude-sonnet-5')).toBe('claude-sonnet-5'); // 1 edit
  });

  it('should return null for unknown models with distance > 2', () => {
    expect(findBestModelMatch('my-unknown-model-xyz')).toBeNull();
  });

  it('should be case insensitive', () => {
    expect(findBestModelMatch('GPT-4O')).toBeTruthy();
  });
});

describe('estimateCost', () => {
  it('should calculate USD cost for known USD model', () => {
    const cost = estimateCost('gpt-4o', 1000000, 500000);
    expect(cost).not.toBeNull();
    // gpt-4o: $2.50/M input, $10/M output
    // 1M input = $2.50, 0.5M output = $5.00, total $7.50
    expect(cost!.usd).toBe(7.5);
    expect(cost!.cny).toBeCloseTo(7.5 * 7.2, 0);
  });

  it('should calculate CNY cost for known CNY model', () => {
    const cost = estimateCost('deepseek-chat', 1000000, 2000000);
    expect(cost).not.toBeNull();
    // deepseek-chat: ¥1/M input, ¥2/M output
    // 1M input = ¥1, 2M output = ¥4, total ¥5
    expect(cost!.cny).toBe(5);
    expect(cost!.usd).toBeCloseTo(5 / 7.2, 4);
  });

  it('should calculate for Anthropic model', () => {
    const cost = estimateCost('claude-sonnet-5', 1000000, 1000000);
    expect(cost).not.toBeNull();
    // claude-sonnet-5: $2/M input, $10/M output
    expect(cost!.usd).toBe(12);
  });

  it('should match by prefix for versioned models', () => {
    const cost = estimateCost('gpt-4o-2024-08-06', 0, 1000000);
    expect(cost).not.toBeNull();
    // Should match gpt-4o prefix
    expect(cost!.usd).toBe(10); // $10/M output only
  });

  it('should return null for completely unknown model', () => {
    const cost = estimateCost('unknown-model-xyz-123', 1000, 1000);
    expect(cost).toBeNull();
  });

  it('should handle zero tokens', () => {
    const cost = estimateCost('gpt-4o', 0, 0);
    expect(cost).not.toBeNull();
    expect(cost!.usd).toBe(0);
    expect(cost!.cny).toBe(0);
  });

  it('should use fuzzy match for slightly misspelled model', () => {
    // 'claude-sonet-5' prefix = 'claude-sonet' → not in table
    // Levenshtein distance to 'claude-sonnet-5' = 1 (insert 'n')
    // claude-sonnet-5: $10/M output
    const cost = estimateCost('claude-sonet-5', 0, 1000000);
    expect(cost).not.toBeNull();
    expect(cost!.usd).toBe(10);
  });

  it('should handle tiny token counts', () => {
    const cost = estimateCost('gpt-4o', 100, 50);
    expect(cost).not.toBeNull();
    // 100 * 2.5 / 1M = 0.00025, 50 * 10 / 1M = 0.0005, total 0.00075
    // With 6 decimal precision, this should be exact
    expect(cost!.usd).toBe(0.00075);
  });
});

describe('PRICING_USD', () => {
  it('should contain major OpenAI models', () => {
    expect(PRICING_USD['gpt-4o']).toBeDefined();
    expect(PRICING_USD['gpt-5']).toBeDefined();
    expect(PRICING_USD['o3']).toBeDefined();
  });

  it('should contain Anthropic models', () => {
    expect(PRICING_USD['claude-sonnet-5']).toBeDefined();
    expect(PRICING_USD['claude-opus-4.8']).toBeDefined();
    expect(PRICING_USD['claude-haiku-4.5']).toBeDefined();
  });
});

describe('PRICING_CNY', () => {
  it('should contain DeepSeek models', () => {
    expect(PRICING_CNY['deepseek-chat']).toBeDefined();
    expect(PRICING_CNY['deepseek-v3.1']).toBeDefined();
    expect(PRICING_CNY['deepseek-r1']).toBeDefined();
  });

  it('should contain Qwen models', () => {
    expect(PRICING_CNY['qwen3-max']).toBeDefined();
    expect(PRICING_CNY['qwen3-plus']).toBeDefined();
  });

  it('should contain all domestic vendor models', () => {
    expect(PRICING_CNY['glm-4.6']).toBeDefined();
    expect(PRICING_CNY['kimi-k2.6']).toBeDefined();
    expect(PRICING_CNY['doubao-seed-1.6']).toBeDefined();
    expect(PRICING_CNY['hunyuan-turbo']).toBeDefined();
    expect(PRICING_CNY['ernie-4.5']).toBeDefined();
    expect(PRICING_CNY['minimax-abab6.5s']).toBeDefined();
    expect(PRICING_CNY['baichuan4']).toBeDefined();
    expect(PRICING_CNY['step-2']).toBeDefined();
    expect(PRICING_CNY['yi-large']).toBeDefined();
  });
});

describe('MODEL_ALIASES', () => {
  it('should map Claude short names to full versions', () => {
    expect(MODEL_ALIASES['claude-sonnet-4']).toBe('claude-sonnet-4.6');
    expect(MODEL_ALIASES['claude-opus-4']).toBe('claude-opus-4.8');
    expect(MODEL_ALIASES['claude-4-sonnet']).toBe('claude-sonnet-4.6');
  });

  it('should map generic short names', () => {
    expect(MODEL_ALIASES['claude-sonnet']).toBe('claude-sonnet-4.6');
    expect(MODEL_ALIASES['claude-opus']).toBe('claude-opus-4.8');
    expect(MODEL_ALIASES['claude-haiku']).toBe('claude-haiku-4.5');
  });

  it('should map domestic model aliases', () => {
    expect(MODEL_ALIASES['qwen-max-latest']).toBe('qwen3-max');
    expect(MODEL_ALIASES['deepseek-v2']).toBe('deepseek-chat');
    expect(MODEL_ALIASES['abab6']).toBe('minimax-abab6.5s');
    expect(MODEL_ALIASES['yi-34b']).toBe('yi-large');
  });

  it('should map Mistral aliases', () => {
    expect(MODEL_ALIASES['mistral']).toBe('mistral-large');
    expect(MODEL_ALIASES['mistral-large-latest']).toBe('mistral-large');
    expect(MODEL_ALIASES['mistral-small-latest']).toBe('mistral-small');
  });

  it('should map xAI aliases', () => {
    expect(MODEL_ALIASES['grok']).toBe('grok-4');
  });

  it('should map Perplexity aliases', () => {
    expect(MODEL_ALIASES['sonar-reasoning-pro']).toBe('sonar-reasoning');
  });
});

describe('estimateCost - new vendors', () => {
  it('should calculate cost for xAI Grok', () => {
    // grok-4: $3/M input, $15/M output
    const cost = estimateCost('grok-4', 1000000, 1000000);
    expect(cost).not.toBeNull();
    expect(cost!.usd).toBe(18);
  });

  it('should calculate cost for grok-4-fast', () => {
    // grok-4-fast: $0.20/M input, $0.50/M output
    const cost = estimateCost('grok-4-fast', 1000000, 0);
    expect(cost).not.toBeNull();
    expect(cost!.usd).toBe(0.2);
  });

  it('should calculate cost for Mistral Large', () => {
    // mistral-large: $2/M input, $6/M output
    const cost = estimateCost('mistral-large', 1000000, 1000000);
    expect(cost).not.toBeNull();
    expect(cost!.usd).toBe(8);
  });

  it('should calculate cost for Mistral Small', () => {
    // mistral-small: $0.20/M input, $0.60/M output
    const cost = estimateCost('mistral-small', 1000000, 1000000);
    expect(cost).not.toBeNull();
    expect(cost!.usd).toBe(0.8);
  });

  it('should calculate cost for Perplexity Sonar', () => {
    // sonar-pro: $5/M input, $15/M output
    const cost = estimateCost('sonar-pro', 1000000, 1000000);
    expect(cost).not.toBeNull();
    expect(cost!.usd).toBe(20);
  });

  it('should calculate cost for Sonar reasoning', () => {
    // sonar-reasoning: $2/M input, $8/M output
    const cost = estimateCost('sonar-reasoning', 1000000, 1000000);
    expect(cost).not.toBeNull();
    expect(cost!.usd).toBe(10);
  });

  it('should calculate cost for doubao-seed-1.6', () => {
    // doubao-seed-1.6: ¥0.8/M input, ¥0.8/M output (CNY)
    const cost = estimateCost('doubao-seed-1.6', 1000000, 1000000);
    expect(cost).not.toBeNull();
    expect(cost!.cny).toBe(1.6);
  });

  it('should calculate cost for kimi-k2.6', () => {
    // kimi-k2.6: ¥6.5/M input, ¥27/M output (CNY)
    const cost = estimateCost('kimi-k2.6', 1000000, 1000000);
    expect(cost).not.toBeNull();
    expect(cost!.cny).toBe(33.5);
  });

  it('should calculate cost for Codestral', () => {
    // codestral: $1/M input, $3/M output
    const cost = estimateCost('codestral', 1000000, 1000000);
    expect(cost).not.toBeNull();
    expect(cost!.usd).toBe(4);
  });

  it('should use fuzzy match for grok-3-mini (precise match)', () => {
    const cost = estimateCost('grok-3-mini', 1000000, 0);
    expect(cost).not.toBeNull();
    expect(cost!.usd).toBe(0.15);
  });
});
