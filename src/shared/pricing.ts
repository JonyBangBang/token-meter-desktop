/**
 * 定价表 + 费用估算 + 模型名模糊匹配
 *
 * 可独立测试的纯函数模块，被 injected.ts 引用后由 esbuild 打包进 IIFE。
 * 定价数据从 shared/pricing-data.ts 导入，确保 injected 和 background 共用同一份数据。
 */

import { USD_MODELS, CNY_MODELS, MODEL_ALIASES as SHARED_ALIASES } from './pricing-data';
import type { ModelPrice } from './pricing-data';
import { USD_TO_CNY } from './constants';

export type { ModelPrice };
export { USD_TO_CNY };

export interface CostEstimate {
  usd: number;
  cny: number;
}

// 重导出共享数据（保持向后兼容的命名）
export const PRICING_USD = USD_MODELS;
export const PRICING_CNY = CNY_MODELS;
export const MODEL_ALIASES = SHARED_ALIASES;

// ===== Levenshtein 距离 =====
export function levenshteinDistance(a: string, b: string): number {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  const matrix: number[][] = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0]![j] = j;
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      matrix[i]![j] = b[i - 1] === a[j - 1]
        ? matrix[i - 1]![j - 1]!
        : Math.min(matrix[i - 1]![j - 1]! + 1, matrix[i]![j - 1]! + 1, matrix[i - 1]![j]! + 1);
    }
  }
  return matrix[b.length]![a.length]!;
}

/** 查找最匹配的已知模型名 (编辑距离 ≤ 2) */
export function findBestModelMatch(model: string): string | null {
  // 1. 别名表
  if (MODEL_ALIASES[model]) return MODEL_ALIASES[model];
  // 2. Levenshtein 距离
  const allModels = [...Object.keys(PRICING_USD), ...Object.keys(PRICING_CNY)];
  let bestMatch: string | null = null;
  let bestDist = Infinity;
  for (const known of allModels) {
    const dist = levenshteinDistance(model.toLowerCase(), known.toLowerCase());
    if (dist <= 2 && dist < bestDist) {
      bestDist = dist;
      bestMatch = known;
    }
  }
  return bestMatch;
}

// ===== 费用估算 =====
export function estimateCost(
  model: string,
  inputTokens: number,
  outputTokens: number
): CostEstimate | null {
  // 先查国内模型表 (CNY)
  const pCny = PRICING_CNY[model];
  if (pCny) {
    const cny = (inputTokens * pCny.input + outputTokens * pCny.output) / 1_000_000;
    return {
      cny: Math.round(cny * 1000000) / 1000000,
      usd: Math.round((cny / USD_TO_CNY) * 1000000) / 1000000,
    };
  }

  // 再查国外模型表 (USD)
  const pUsd = PRICING_USD[model];
  if (pUsd) {
    const usd = (inputTokens * pUsd.input + outputTokens * pUsd.output) / 1_000_000;
    return {
      usd: Math.round(usd * 1000000) / 1000000,
      cny: Math.round(usd * USD_TO_CNY * 100) / 100,
    };
  }

  // 模型名前缀匹配 (处理版本号后缀)
  const parts = model.split('-');
  const prefix = parts.slice(0, 2).join('-');
  const pPrefixCny = PRICING_CNY[prefix];
  if (pPrefixCny) {
    const cny = (inputTokens * pPrefixCny.input + outputTokens * pPrefixCny.output) / 1_000_000;
    return { cny: Math.round(cny * 1000000) / 1000000, usd: Math.round((cny / USD_TO_CNY) * 1000000) / 1000000 };
  }
  const pPrefixUsd = PRICING_USD[prefix];
  if (pPrefixUsd) {
    const usd = (inputTokens * pPrefixUsd.input + outputTokens * pPrefixUsd.output) / 1_000_000;
    return { usd: Math.round(usd * 1000000) / 1000000, cny: Math.round(usd * USD_TO_CNY * 100) / 100 };
  }

  // 模糊匹配 (别名表 + Levenshtein 距离)
  const fuzzyMatch = findBestModelMatch(model);
  if (fuzzyMatch) {
    const pFuzzyCny = PRICING_CNY[fuzzyMatch];
    if (pFuzzyCny) {
      const cny = (inputTokens * pFuzzyCny.input + outputTokens * pFuzzyCny.output) / 1_000_000;
      return { cny: Math.round(cny * 1000000) / 1000000, usd: Math.round((cny / USD_TO_CNY) * 1000000) / 1000000 };
    }
    const pFuzzyUsd = PRICING_USD[fuzzyMatch];
    if (pFuzzyUsd) {
      const usd = (inputTokens * pFuzzyUsd.input + outputTokens * pFuzzyUsd.output) / 1_000_000;
      return { usd: Math.round(usd * 1000000) / 1000000, cny: Math.round(usd * USD_TO_CNY * 100) / 100 };
    }
  }

  return null;
}
