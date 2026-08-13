/**
 * 数据持久化 — 纯函数模块（不依赖 Electron）
 *
 * 将今日统计与设置写入指定目录下的 JSON 文件。
 * 由 proxy-manager 传入 app.getPath('userData') 下的数据目录。
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs'
import { join } from 'path'
import type { DailyStats } from '../shared/types'

const DATA_FILE = 'today-data.json'
const SETTINGS_FILE = 'settings.json'

export interface AppSettings {
  port: number
  /** 是否启用 HTTPS MITM 解密（默认关，需用户安装 CA 证书） */
  mitmEnabled: boolean
}

export const DEFAULT_SETTINGS: AppSettings = { port: 7890, mitmEnabled: false }

function ensureDir(dir: string): string {
  mkdirSync(dir, { recursive: true })
  return dir
}

/** 读取今日统计数据；不存在或损坏时返回 null */
export function loadTodayData(dir: string): DailyStats | null {
  const file = join(ensureDir(dir), DATA_FILE)
  if (!existsSync(file)) return null
  try {
    return JSON.parse(readFileSync(file, 'utf-8')) as DailyStats
  } catch {
    return null
  }
}

export function saveTodayData(dir: string, data: DailyStats): void {
  try {
    writeFileSync(join(ensureDir(dir), DATA_FILE), JSON.stringify(data), { mode: 0o600 })
  } catch (err) {
    console.error('[TokenMeter] 保存今日数据失败:', (err as Error).message)
  }
}

export function loadSettings(dir: string): AppSettings {
  const file = join(ensureDir(dir), SETTINGS_FILE)
  if (!existsSync(file)) return { ...DEFAULT_SETTINGS }
  try {
    const s = JSON.parse(readFileSync(file, 'utf-8'))
    return { ...DEFAULT_SETTINGS, ...s }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(dir: string, settings: AppSettings): void {
  try {
    writeFileSync(join(ensureDir(dir), SETTINGS_FILE), JSON.stringify(settings), { mode: 0o600 })
  } catch (err) {
    console.error('[TokenMeter] 保存设置失败:', (err as Error).message)
  }
}
