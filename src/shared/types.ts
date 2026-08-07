/**
 * Token Meter - 共享类型定义
 */

/** 单次 API 调用提取的 Token 用量 */
export interface TokenUsage {
  /** 模型名称 (如 gpt-4o, claude-3-5-sonnet) */
  model: string;
  /** 输入 Token 数 */
  inputTokens: number;
  /** 输出 Token 数 */
  outputTokens: number;
  /** 总 Token 数 */
  totalTokens: number;
  /** 捕获时间戳 (ms) */
  timestamp: number;
  /** 数据来源 */
  source: 'api' | 'local';
  /** 费用估算 */
  cost: CostEstimate | null;
}

/** 费用估算 */
export interface CostEstimate {
  /** 美元金额 */
  usd: number;
  /** 人民币金额 */
  cny: number;
}

/** 模型定价 (per 1M tokens) */
export interface ModelPricing {
  /** 输入价格 */
  input: number;
  /** 输出价格 */
  output: number;
  /** 币种 */
  currency: 'USD' | 'CNY';
}

/** 每日统计 */
export interface DailyStats {
  date: string;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCost: number;
  conversations: ConversationRecord[];
}

/** 单次对话记录 */
export interface ConversationRecord {
  model: string;
  inputTokens: number;
  outputTokens: number;
  timestamp: number;
  cost: number;
}

/** Runtime Message 类型 */
export type RuntimeMessage =
  | { type: 'TOKEN_USAGE'; payload: TokenUsage }
  | { type: 'GET_TODAY_DATA' }
  | { type: 'GET_TODAY_DATA_RESPONSE'; data: DailyStats | null };

/** 用户设置 */
export interface UserSettings {
  dailyTokenBudget: number;
  monthlyTokenBudget: number;
  alertThreshold: number;
  alertEnabled: boolean;
  theme: 'dark' | 'light' | 'auto';
}
