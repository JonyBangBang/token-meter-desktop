/**
 * IPC 处理器 — 薄层，委托给 proxyManager。
 */

import { ipcMain } from 'electron'
import { proxyManager } from './proxy-manager'

export function setupIpcHandlers(): void {
  // 代理控制
  ipcMain.handle('proxy:getStatus', () => proxyManager.getStatus())

  ipcMain.handle('proxy:start', async () => {
    try {
      await proxyManager.start()
      return { success: true, port: proxyManager.getStatus().port }
    } catch (err: any) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('proxy:stop', async () => {
    try {
      await proxyManager.stop()
      return { success: true }
    } catch (err: any) {
      return { success: false, error: err.message }
    }
  })

  // 数据
  ipcMain.handle('data:getToday', () => proxyManager.getTodayData())
  ipcMain.handle('data:clearToday', () => {
    proxyManager.clearTodayData()
    return { success: true }
  })
}
