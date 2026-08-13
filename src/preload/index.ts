/**
 * Preload Script
 *
 * 通过 contextBridge 暴露安全的 API 给渲染进程。
 */

import { contextBridge, ipcRenderer } from 'electron'

const api = {
  /** 获取今日数据 */
  getTodayData: (): Promise<any> => ipcRenderer.invoke('data:getToday'),

  /** 清除今日数据 */
  clearTodayData: (): Promise<any> => ipcRenderer.invoke('data:clearToday'),

  /** 代理控制 */
  proxy: {
    getStatus: (): Promise<{ running: boolean; port: number; mitmEnabled: boolean; error: string | null }> =>
      ipcRenderer.invoke('proxy:getStatus'),
    start: (): Promise<{ success: boolean; port?: number; error?: string }> =>
      ipcRenderer.invoke('proxy:start'),
    stop: (): Promise<{ success: boolean }> =>
      ipcRenderer.invoke('proxy:stop'),
    setPort: (port: number): Promise<{ success: boolean; port: number; error?: string }> =>
      ipcRenderer.invoke('proxy:setPort', port),
    setMitm: (enabled: boolean): Promise<{ success: boolean; error?: string }> =>
      ipcRenderer.invoke('proxy:setMitm', enabled)
  },

  /** CA 证书引导 */
  ca: {
    getCertPath: (): Promise<string> => ipcRenderer.invoke('ca:getCertPath'),
    reveal: (): Promise<{ success: boolean }> => ipcRenderer.invoke('ca:reveal')
  },

  /** 监听 usage 更新事件（主进程 → 渲染进程推送） */
  onUsageUpdate: (callback: (data: any) => void) => {
    const handler = (_event: any, data: any) => callback(data)
    ipcRenderer.on('usage:updated', handler)
    return () => ipcRenderer.removeListener('usage:updated', handler)
  },

  /** 监听代理状态变更 */
  onProxyStatusChange: (callback: (status: any) => void) => {
    const handler = (_event: any, status: any) => callback(status)
    ipcRenderer.on('proxy:statusChanged', handler)
    return () => ipcRenderer.removeListener('proxy:statusChanged', handler)
  }
}

contextBridge.exposeInMainWorld('tokenMeter', api)

export type TokenMeterAPI = typeof api
