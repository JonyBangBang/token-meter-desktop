import { describe, it, expect } from 'vitest'
import { getLocalDateKey } from '../shared/date-utils'

describe('getLocalDateKey', () => {
  it('formats as YYYY-MM-DD', () => {
    expect(getLocalDateKey(new Date(2026, 7, 13, 12, 0, 0))).toBe('2026-08-13')
  })

  it('zero-pads single digit month and day', () => {
    expect(getLocalDateKey(new Date(2026, 0, 5))).toBe('2026-01-05')
    expect(getLocalDateKey(new Date(2026, 11, 31))).toBe('2026-12-31')
  })

  it('uses local timezone components (not UTC)', () => {
    // 本地 2026-01-05 03:00 —— 若实现误用 toISOString() 的 UTC 日期，
    // 在非 UTC 时区（如 UTC+8）会得到 2026-01-04，此处应仍为 2026-01-05
    const d = new Date(2026, 0, 5, 3, 0, 0)
    expect(getLocalDateKey(d)).toBe('2026-01-05')
  })
})
