/**
 * Token Meter Desktop — Electron Main Process
 *
 * 管理窗口生命周期、IPC 通信、应用菜单。
 * HTTP 代理服务器由 proxy/server.ts 独立管理。
 */

import { app, BrowserWindow, ipcMain, shell } from 'electron'
import { join } from 'path'
import { setupIpcHandlers } from './ipc-handlers'

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 440,
    height: 720,
    minWidth: 360,
    minHeight: 500,
    title: 'Token Meter',
    backgroundColor: '#0d0e16',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 12, y: 12 },
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  // 开发模式加载 dev server，生产模式加载打包文件
  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  // 外部链接在浏览器打开
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })
}

// ===== App 生命周期 =====
app.whenReady().then(async () => {
  setupIpcHandlers()
  createWindow()

  // 自动启动代理
  const { proxyManager } = await import('./proxy-manager')
  try {
    await proxyManager.start()
    console.log('[TokenMeter] 代理自动启动成功')
  } catch (err: any) {
    console.error('[TokenMeter] 代理自动启动失败:', err.message)
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// 单实例锁
const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })
}

export { mainWindow }
