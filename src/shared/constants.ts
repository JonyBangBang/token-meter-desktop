/**
 * Token Meter - 共享常量
 */

/** USD → CNY 汇率 */
export const USD_TO_CNY = 7.2;

/** chrome.storage.local 存储键 */
export const STORAGE_KEY = 'tokenMeterData';

/** 定价缓存键 */
export const PRICING_CACHE_KEY = 'pricingCache';

/** 定价缓存有效期 (ms) */
export const PRICING_CACHE_TTL = 24 * 3600 * 1000; // 24 hours

/** 定价数据远程地址 (GitHub raw) */
export const PRICING_REMOTE_URL =
  'https://raw.githubusercontent.com/user/token-meter-pricing/main/pricing.json';

/** 最多保存的对话记录数 */
export const MAX_CONVERSATIONS = 1000;

/** 浮标 UI z-index */
export const WIDGET_Z_INDEX = 999999;
