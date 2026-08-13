/**
 * 有界缓冲区累加器
 *
 * 用于代理转发时收集请求/响应体以便后续分析，
 * 同时避免对超大响应/上传无界缓冲导致内存耗尽（OOM）。
 *
 * 超过上限后丢弃已收集内容并标记 overflow，
 * 后续 push 均为 no-op，toString 返回 null。
 */

const DEFAULT_MAX_BYTES = 10 * 1024 * 1024 // 10MB

export class BufferAccumulator {
  private chunks: Buffer[] = []
  private length = 0
  private overflow = false
  private readonly maxBytes: number

  constructor(maxBytes: number = DEFAULT_MAX_BYTES) {
    this.maxBytes = maxBytes
  }

  /** 追加一个 chunk；超出上限后不再保留任何内容 */
  push(chunk: Buffer): void {
    if (this.overflow) return
    this.length += chunk.length
    if (this.length > this.maxBytes) {
      this.overflow = true
      this.chunks = []
      return
    }
    this.chunks.push(chunk)
  }

  /** 是否已超出上限 */
  isOverflow(): boolean {
    return this.overflow
  }

  /** 已累计字节数 */
  size(): number {
    return this.length
  }

  /** 以字符串返回已累计内容；溢出或为空时返回 null */
  toString(encoding: BufferEncoding = 'utf-8'): string | null {
    if (this.overflow || this.chunks.length === 0) return null
    return Buffer.concat(this.chunks).toString(encoding)
  }
}
