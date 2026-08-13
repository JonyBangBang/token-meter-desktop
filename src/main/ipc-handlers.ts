/**
 * IPC 处理器 — 薄层，委托给 proxyManager。
 */

import { ipcMain, shell } from 'electron'
import { proxyManager } from './proxy-manager'
import { getOrCreateCA, getCACertPath } from './proxy/cert'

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

  ipcMain.handle('proxy:setPort', async (_event, port: number) => {
    try {
      proxyManager.setPort(port)
      return { success: true, port: proxyManager.getStatus().port }
    } catch (err: any) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('proxy:setMitm', async (_event, enabled: boolean) => {
    try {
      proxyManager.setMitm(enabled)
      return { success: true }
    } catch (err: any) {
      return { success: false, error: err.message }
    }
  })

  // ===== CA 证书引导 =====
  ipcMain.handle('ca:getCertPath', () => {
    getOrCreateCA() // 确保 CA 已生成
    return getCACertPath()
  })

  ipcMain.handle('ca:reveal', () => {
    getOrCreateCA()
    shell.showItemInFolder(getCACertPath())
    return { success: true }
  })

  // 数据
  ipcMain.handle('data:getToday', () => proxyManager.getTodayData())
  ipcMain.handle('data:clearToday', () => {
    proxyManager.clearTodayData()
    return { success: true }
  })
}
