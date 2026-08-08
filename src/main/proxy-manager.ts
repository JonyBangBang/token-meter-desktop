/**
 * 代理管理器 — 单例
 *
 * 供 main process 和 ipc-handlers 共享同一代理实例。
 */

import { ProxyServer } from './proxy/server'
import { BrowserWindow } from 'electron'
import type { CapturedUsage } from './proxy/interceptor'

const DEFAULT_PORT = 7890

let instance: ProxyServer | null = null

// ===== 数据存储 (与 ipc-handlers 共享) =====
interface TodayData {
  date: string
  totalInputTokens: number
  totalOutputTokens: number
  totalCost: number
  conversations: Array<{
    model: string
    inputTokens: number
    outputTokens: number
    timestamp: number
    cost: number
  }>
}

let todayData: TodayData = {
  date: new Date().toISOString().split('T')[0]!,
  totalInputTokens: 0,
  totalOutputTokens: 0,
  totalCost: 0,
  conversations: []
}

function broadcast(): void {
  for (const win of BrowserWindow.getAllWindows()) {
    try { win.webContents.send('usage:updated', todayData) } catch { /* ignore */ }
  }
}

function rolloverCheck(): void {
  const today = new Date().toISOString().split('T')[0]!
  if (todayData.date !== today) {
    todayData = {
      date: today,
      totalInputTokens: 0,
      totalOutputTokens: 0,
      totalCost: 0,
      conversations: []
    }
  }
}

export const proxyManager = {
  async start(): Promise<void> {
    if (instance?.isRunning()) return

    instance = new ProxyServer({ port: DEFAULT_PORT })

    instance.onUsage((usage: CapturedUsage) => {
      rolloverCheck()
      todayData.totalInputTokens += usage.inputTokens
      todayData.totalOutputTokens += usage.outputTokens
      todayData.totalCost += usage.cost?.usd ?? 0
      todayData.conversations.push({
        model: usage.model,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        timestamp: usage.timestamp,
        cost: usage.cost?.usd ?? 0
      })
      if (todayData.conversations.length > 2000) {
        todayData.conversations = todayData.conversations.slice(-2000)
      }
      broadcast()
    })

    await instance.start()
  },

  async stop(): Promise<void> {
    if (!instance) return
    await instance.stop()
    instance = null
  },

  getStatus(): { running: boolean; port: number } {
    return {
      running: instance?.isRunning() ?? false,
      port: DEFAULT_PORT
    }
  },

  getTodayData(): TodayData {
    rolloverCheck()
    return todayData
  },

  clearTodayData(): void {
    todayData = {
      date: new Date().toISOString().split('T')[0]!,
      totalInputTokens: 0,
      totalOutputTokens: 0,
      totalCost: 0,
      conversations: []
    }
    broadcast()
  }
}
