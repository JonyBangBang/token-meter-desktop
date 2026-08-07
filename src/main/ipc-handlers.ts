/**
 * IPC 处理器 — Main Process 端
 *
 * 处理渲染进程发来的数据请求。
 * 当前为骨架实现，后续 D2/D3 阶段接入真实的代理和存储。
 */

import { ipcMain } from 'electron'

// ===== 类型 =====
interface UsagePayload {
  model: string
  inputTokens: number
  outputTokens: number
  timestamp: number
  cost?: { usd: number; cny: number } | null
}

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

// 内存存储 (后续 D4 替换为 SQLite)
let todayData: TodayData = {
  date: new Date().toISOString().split('T')[0]!,
  totalInputTokens: 0,
  totalOutputTokens: 0,
  totalCost: 0,
  conversations: []
}

export function setupIpcHandlers(): void {
  // 接收 usage 数据（来自代理服务器）
  ipcMain.handle('usage:add', (_event, usage: UsagePayload) => {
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
    // 限制内存中的会话数量
    if (todayData.conversations.length > 2000) {
      todayData.conversations = todayData.conversations.slice(-2000)
    }
    return { success: true }
  })

  // 获取今日数据
  ipcMain.handle('data:getToday', () => {
    // 日期变更时重置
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
    return todayData
  })

  // 清除今日数据
  ipcMain.handle('data:clearToday', () => {
    todayData.totalInputTokens = 0
    todayData.totalOutputTokens = 0
    todayData.totalCost = 0
    todayData.conversations = []
    return { success: true }
  })

  // 代理状态 (骨架)
  ipcMain.handle('proxy:getStatus', () => {
    return { running: false, port: 7890 }
  })

  ipcMain.handle('proxy:start', () => {
    return { success: true, port: 7890 }
  })

  ipcMain.handle('proxy:stop', () => {
    return { success: true }
  })
}
