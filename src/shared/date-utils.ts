/**
 * 本地日期工具
 *
 * 注意：不要用 toISOString().split('T')[0]，那是 UTC 日期，
 * 会导致"今日"在北京时间早 8 点才翻日。
 */

/** 返回本地时区的 YYYY-MM-DD 日期键 */
export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
