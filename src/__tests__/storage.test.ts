import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import {
  loadTodayData,
  saveTodayData,
  loadSettings,
  saveSettings,
  DEFAULT_SETTINGS
} from '../main/storage'
import type { DailyStats } from '../shared/types'

describe('storage persistence', () => {
  let dir: string

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'token-meter-test-'))
  })

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  it('returns null when no data file exists', () => {
    expect(loadTodayData(dir)).toBeNull()
  })

  it('round-trips today data', () => {
    const data: DailyStats = {
      date: '2026-08-13',
      totalInputTokens: 10,
      totalOutputTokens: 20,
      totalCost: 0.001,
      conversations: [
        { model: 'gpt-4o', inputTokens: 10, outputTokens: 20, timestamp: 123, cost: 0.001 }
      ]
    }
    saveTodayData(dir, data)
    expect(loadTodayData(dir)).toEqual(data)
  })

  it('returns defaults when settings missing', () => {
    expect(loadSettings(dir)).toEqual(DEFAULT_SETTINGS)
  })

  it('round-trips settings', () => {
    saveSettings(dir, { port: 9999, mitmEnabled: true })
    expect(loadSettings(dir)).toEqual({ port: 9999, mitmEnabled: true })
  })

  it('mitmEnabled defaults to false', () => {
    expect(DEFAULT_SETTINGS.mitmEnabled).toBe(false)
    expect(loadSettings(dir).mitmEnabled).toBe(false)
  })

  it('tolerates corrupt settings file and returns defaults', () => {
    writeFileSync(join(dir, 'settings.json'), '{invalid json')
    expect(loadSettings(dir)).toEqual(DEFAULT_SETTINGS)
  })
})
