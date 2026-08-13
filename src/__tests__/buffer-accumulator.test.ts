import { describe, it, expect } from 'vitest'
import { BufferAccumulator } from '../main/proxy/buffer-accumulator'

describe('BufferAccumulator', () => {
  it('concatenates chunks preserving multibyte UTF-8 across chunk boundaries', () => {
    const acc = new BufferAccumulator()
    const text = '你好，世界 🌍'
    const buf = Buffer.from(text, 'utf-8')
    // 人为把多字节字符切在两个 chunk 之间
    const mid = Math.floor(buf.length / 2)
    acc.push(buf.subarray(0, mid))
    acc.push(buf.subarray(mid))
    expect(acc.toString()).toBe(text)
  })

  it('returns null for empty input', () => {
    const acc = new BufferAccumulator()
    expect(acc.toString()).toBeNull()
    expect(acc.size()).toBe(0)
    expect(acc.isOverflow()).toBe(false)
  })

  it('drops content and marks overflow once cap exceeded', () => {
    const acc = new BufferAccumulator(10)
    acc.push(Buffer.from('12345'))
    acc.push(Buffer.from('67890'))
    acc.push(Buffer.from('X')) // 11 > 10 → overflow
    expect(acc.isOverflow()).toBe(true)
    expect(acc.toString()).toBeNull()
  })

  it('keeps content under the cap', () => {
    const acc = new BufferAccumulator(10)
    acc.push(Buffer.from('hello'))
    expect(acc.isOverflow()).toBe(false)
    expect(acc.toString()).toBe('hello')
  })

  it('ignores pushes after overflow', () => {
    const acc = new BufferAccumulator(5)
    acc.push(Buffer.from('12345')) // 5, not yet over cap
    acc.push(Buffer.from('X'))     // 6 → overflow
    const sizeAfterOverflow = acc.size()
    acc.push(Buffer.from('Y'))     // should be ignored
    expect(acc.isOverflow()).toBe(true)
    expect(acc.size()).toBe(sizeAfterOverflow)
    expect(acc.toString()).toBeNull()
  })
})
