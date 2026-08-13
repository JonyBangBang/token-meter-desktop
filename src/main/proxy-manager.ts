/**
 * 代理管理器 — 单例
 *
 * 供 main process 和 ipc-handlers 共享同一代理实例。
 */

import { ProxyServer } from './proxy/server'
import { BrowserWindow, app } from 'electron'
import { join } from 'path'
import { getLocalDateKey } from '../shared/date-utils'
import { loadTodayData, saveTodayData, loadSettings, saveSettings } from './storage'
import type { DailyStats } from '../shared/types'
import type { CapturedUsage } from './proxy/interceptor'

let instance: ProxyServer | null = null
let initialized = false
let currentPort = 7890
let currentMitm = false
let lastError: string | null = null

// 注意：不能模块加载时调用 app.getPath（proxy-manager 会在 app ready 前被 import）
const dataDir = (): string => join(app.getPath('userData'), 'data')

let todayData: DailyStats = {
  date: getLocalDateKey(),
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

function broadcastStatus(): void {
  const status = {
    running: instance?.isRunning() ?? false,
    port: currentPort,
    mitmEnabled: currentMitm,
    error: lastError
  }
  for (const win of BrowserWindow.getAllWindows()) {
    try { win.webContents.send('proxy:statusChanged', status) } catch { /* ignore */ }
  }
}

function persistSettings(): void {
  saveSettings(dataDir(), { port: currentPort, mitmEnabled: currentMitm })
}

function rolloverCheck(): void {
  const today = getLocalDateKey()
  if (todayData.date !== today) {
    todayData = {
      date: today,
      totalInputTokens: 0,
      totalOutputTokens: 0,
      totalCost: 0,
      conversations: []
    }
    saveTodayData(dataDir(), todayData)
  }
}

export const proxyManager = {
  async start(): Promise<void> {
    if (instance?.isRunning()) return

    // 首次启动时从磁盘恢复端口与数据
    if (!initialized) {
      const settings = loadSettings(dataDir())
      currentPort = settings.port
      currentMitm = settings.mitmEnabled
      const persisted = loadTodayData(dataDir())
      if (persisted) todayData = persisted
      rolloverCheck()
      initialized = true
    }

    instance = new ProxyServer({ port: currentPort, mitmEnabled: currentMitm })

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
      saveTodayData(dataDir(), todayData)
      broadcast()
    })

    try {
      await instance.start()
      lastError = null
    } catch (err: any) {
      lastError = err.message || String(err)
      instance = null
      broadcastStatus()
      throw err
    }
    broadcastStatus()
  },

  async stop(): Promise<void> {
    if (!instance) return
    await instance.stop()
    instance = null
    broadcastStatus()
  },

  setPort(port: number): void {
    if (instance?.isRunning()) {
      throw new Error('请先停止代理再修改端口')
    }
    const p = Math.floor(Number(port))
    if (!Number.isInteger(p) || p < 1 || p > 65535) {
      throw new Error('端口需为 1-65535 的整数')
    }
    currentPort = p
    persistSettings()
    broadcastStatus()
  },

  setMitm(enabled: boolean): void {
    currentMitm = !!enabled
    persistSettings()
    instance?.setMitmEnabled(currentMitm)
    broadcastStatus()
  },

  getStatus(): { running: boolean; port: number; mitmEnabled: boolean; error: string | null } {
    // 未运行时以持久化设置为准，确保 UI 展示最新端口/开关状态
    const settings = loadSettings(dataDir())
    return {
      running: instance?.isRunning() ?? false,
      port: instance?.isRunning() ? currentPort : settings.port,
      mitmEnabled: instance?.isRunning() ? currentMitm : settings.mitmEnabled,
      error: lastError
    }
  },

  getTodayData(): DailyStats {
    rolloverCheck()
    return todayData
  },

  clearTodayData(): void {
    todayData = {
      date: getLocalDateKey(),
      totalInputTokens: 0,
      totalOutputTokens: 0,
      totalCost: 0,
      conversations: []
    }
    saveTodayData(dataDir(), todayData)
    broadcast()
  }
}
