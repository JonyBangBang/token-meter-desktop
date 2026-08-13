/**
 * Token Meter Desktop — Renderer Dashboard
 *
 * 数据展示层：概览卡片、趋势图、模型分布、会话时间线。
 * 通过 preload 暴露的 tokenMeter API 与主进程通信。
 */

import { Chart, registerables } from 'chart.js'
import { USD_TO_CNY } from '@/shared/constants'
import { getLocalDateKey } from '@/shared/date-utils'
Chart.register(...registerables)

// ===== 类型 =====
interface Conversation {
  model: string
  inputTokens: number
  outputTokens: number
  timestamp: number
  cost: number
}

interface TodayData {
  date: string
  totalInputTokens: number
  totalOutputTokens: number
  totalCost: number
  conversations: Conversation[]
}

declare global {
  interface Window {
    tokenMeter: {
      getTodayData: () => Promise<TodayData>
      clearTodayData: () => Promise<{ success: boolean }>
      proxy: {
        getStatus: () => Promise<{ running: boolean; port: number; mitmEnabled: boolean; error: string | null }>
        start: () => Promise<{ success: boolean; port?: number; error?: string }>
        stop: () => Promise<{ success: boolean }>
        setPort: (port: number) => Promise<{ success: boolean; port: number; error?: string }>
        setMitm: (enabled: boolean) => Promise<{ success: boolean; error?: string }>
      }
      ca: {
        getCertPath: () => Promise<string>
        reveal: () => Promise<{ success: boolean }>
      }
      onUsageUpdate: (cb: (data: any) => void) => () => void
      onProxyStatusChange: (cb: (status: any) => void) => () => void
    }
  }
}

// ===== DOM 工具 =====
function $(id: string): HTMLElement | null {
  return document.getElementById(id)
}

function safeText(id: string, text: string): void {
  const el = $(id)
  if (el) el.textContent = text
}

function formatTokenCount(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M'
  if (n >= 1_000) return (n / 1_000).toFixed(0) + 'k'
  return String(n)
}

function formatTime(ts: number): string {
  const d = new Date(ts)
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')
}

// ===== 渲染 =====
function renderData(data: TodayData): void {
  const totalTokens = data.totalInputTokens + data.totalOutputTokens
  safeText('inputVal', data.totalInputTokens.toLocaleString())
  safeText('outputVal', data.totalOutputTokens.toLocaleString())
  safeText('totalVal', totalTokens.toLocaleString())
  safeText('countVal', String(data.conversations.length))
  safeText('costUsd', '$' + data.totalCost.toFixed(4))
  safeText('costCny', '(≈¥' + (data.totalCost * USD_TO_CNY).toFixed(2) + ')')
  renderTimeline(data.conversations)
  updateModelChart(data)
}

function renderTimeline(conversations: Conversation[]): void {
  const timeline = $('timeline')
  if (!timeline) return
  if (conversations.length === 0) {
    timeline.innerHTML = `<div class="empty-state"><div class="empty-state-icon">🎯</div>暂无会话<br><span class="empty-state-sub">启动代理后自动捕获</span></div>`
    return
  }
  const recent = conversations.slice(-20).reverse()
  timeline.innerHTML = recent.map(c => `
    <div class="timeline-item">
      <div class="timeline-dot"></div>
      <div class="timeline-info">
        <div class="timeline-model">${escapeHtml(c.model)}</div>
        <div class="timeline-tokens">in:${c.inputTokens.toLocaleString()} out:${c.outputTokens.toLocaleString()}${c.cost > 0 ? ' · $' + c.cost.toFixed(4) : ''}</div>
      </div>
      <div class="timeline-time">${formatTime(c.timestamp)}</div>
    </div>`).join('')
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

// ===== 图表 =====
let modelChart: Chart<'doughnut'> | null = null

function updateModelChart(data: TodayData): void {
  const canvas = document.getElementById('modelChart') as HTMLCanvasElement | null
  if (!canvas) return
  if (modelChart) modelChart.destroy()

  const byModel: Record<string, number> = {}
  for (const c of data.conversations) {
    byModel[c.model] = (byModel[c.model] || 0) + c.inputTokens + c.outputTokens
  }
  const entries = Object.entries(byModel).sort((a, b) => b[1] - a[1])
  const colors = ['#4ade80', '#60a5fa', '#fbbf24', '#c084fc', '#f87171', '#fb923c', '#22d3ee', '#a78bfa']

  modelChart = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels: entries.length > 0 ? entries.map(e => e[0]) : ['暂无数据'],
      datasets: [{
        data: entries.length > 0 ? entries.map(e => e[1]) : [1],
        backgroundColor: entries.length > 0 ? entries.map((_, i) => colors[i % colors.length] + 'cc') : ['rgba(255,255,255,0.05)'],
        borderColor: '#0d0e16',
        borderWidth: 2,
        hoverOffset: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '62%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: '#9aa0b4', font: { size: 10 }, boxWidth: 10, padding: 8 }
        }
      }
    }
  })
}

// 趋势图 (占位)
function initTrendChart(): void {
  const canvas = document.getElementById('trendChart') as HTMLCanvasElement | null
  if (!canvas) return
  new Chart(canvas, {
    type: 'line',
    data: {
      labels: ['启动代理后自动记录'],
      datasets: [
        { label: 'Input', data: [0], borderColor: '#4ade80', backgroundColor: 'rgba(74,222,128,0.1)', fill: true, tension: 0.3, pointRadius: 0 },
        { label: 'Output', data: [0], borderColor: '#60a5fa', backgroundColor: 'rgba(96,165,250,0.1)', fill: true, tension: 0.3, pointRadius: 0 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom', labels: { color: '#888', font: { size: 10 }, boxWidth: 12, padding: 8 } } },
      scales: {
        x: { ticks: { color: '#555', font: { size: 9 } }, grid: { display: false } },
        y: { ticks: { color: '#555', font: { size: 9 }, callback: (v) => Number(v) > 999 ? Math.round(Number(v) / 1000) + 'k' : v }, grid: { color: 'rgba(255,255,255,0.04)' } }
      }
    }
  })
}

// ===== 代理控制 =====
let proxyRunning = false
let proxyError: string | null = null
let mitmEnabled = false

function updateMitmUI(): void {
  const toggle = $('mitmToggle') as HTMLInputElement | null
  if (toggle) toggle.checked = mitmEnabled
}

async function toggleMitm(): Promise<void> {
  const toggle = $('mitmToggle') as HTMLInputElement | null
  if (!toggle) return
  const result = await window.tokenMeter.proxy.setMitm(toggle.checked)
  if (result.success) {
    mitmEnabled = toggle.checked
  } else {
    proxyError = result.error || '切换 MITM 失败'
  }
  updateMitmUI()
  updateProxyUI()
}

async function revealCA(): Promise<void> {
  await window.tokenMeter.ca.reveal()
}

async function loadCaPath(): Promise<void> {
  try {
    const path = await window.tokenMeter.ca.getCertPath()
    const el = $('caPath')
    if (el) el.textContent = path
  } catch { /* ignore */ }
}

function updateProxyUI(): void {
  const statusEl = $('proxyStatus')
  const toggleBtn = $('proxyToggle') as HTMLButtonElement | null
  const errorEl = $('proxyError')
  if (statusEl) {
    statusEl.textContent = proxyRunning
      ? '代理运行中'
      : (proxyError ? '代理启动失败' : '代理未启动')
    statusEl.className = 'proxy-status ' + (proxyRunning ? 'live' : 'dead')
  }
  if (toggleBtn) {
    toggleBtn.textContent = proxyRunning ? '⏸ 停止代理' : '▶ 启动代理'
  }
  if (errorEl) {
    errorEl.textContent = proxyError || ''
  }
}

async function toggleProxy(): Promise<void> {
  if (proxyRunning) {
    await window.tokenMeter.proxy.stop()
    proxyRunning = false
    proxyError = null
  } else {
    const result = await window.tokenMeter.proxy.start()
    proxyRunning = result.success
    proxyError = result.success ? null : (result.error || '启动失败')
  }
  updateProxyUI()
}

async function savePort(): Promise<void> {
  const input = $('proxyPort') as HTMLInputElement | null
  if (!input) return
  const port = parseInt(input.value, 10)
  const result = await window.tokenMeter.proxy.setPort(port)
  if (result.success) {
    proxyError = null
    input.value = String(result.port)
  } else {
    proxyError = result.error || '端口设置失败'
  }
  updateProxyUI()
}

// ===== 导出 =====
async function exportCSV(): Promise<void> {
  const data = await window.tokenMeter.getTodayData()
  const headers = ['timestamp', 'model', 'inputTokens', 'outputTokens', 'cost']
  const rows = data.conversations.map(c =>
    [new Date(c.timestamp).toISOString(), c.model, c.inputTokens, c.outputTokens, c.cost.toFixed(6)].join(',')
  )
  const csv = [headers.join(','), ...rows].join('\n')
  // Electron 中通过创建 Blob 下载
  const blob = new Blob([csv], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `token-meter-${data.date}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

async function clearToday(): Promise<void> {
  if (!window.confirm('确定要清除今日所有数据吗？此操作不可撤销。')) return
  await window.tokenMeter.clearTodayData()
  renderData({
    date: getLocalDateKey(),
    totalInputTokens: 0,
    totalOutputTokens: 0,
    totalCost: 0,
    conversations: []
  })
  if (modelChart) { modelChart.destroy(); modelChart = null }
}

// ===== 初始化 =====
async function init(): Promise<void> {
  // 加载初始数据
  try {
    const data = await window.tokenMeter.getTodayData()
    renderData(data)
  } catch { /* preload not ready */ }

  // 初始化图表
  initTrendChart()

  // 监听 usage 更新
  window.tokenMeter.onUsageUpdate((_data) => {
    window.tokenMeter.getTodayData().then(renderData)
  })

  // 检查代理状态
  try {
    const status = await window.tokenMeter.proxy.getStatus()
    proxyRunning = status.running
    proxyError = status.error || null
    mitmEnabled = !!status.mitmEnabled
    const portInput = $('proxyPort') as HTMLInputElement | null
    if (portInput) portInput.value = String(status.port)
  } catch { /* ignore */ }
  updateProxyUI()
  updateMitmUI()
  loadCaPath()

  // 监听代理状态变更（主进程推送，用于自动启动/失败时同步 UI）
  window.tokenMeter.onProxyStatusChange((status) => {
    proxyRunning = !!status.running
    proxyError = status.error || null
    mitmEnabled = !!status.mitmEnabled
    if (typeof status.port === 'number') {
      const input = $('proxyPort') as HTMLInputElement | null
      if (input && document.activeElement !== input) {
        input.value = String(status.port)
      }
    }
    updateProxyUI()
    updateMitmUI()
  })

  // 绑定 UI 事件
  const toggleBtn = $('proxyToggle')
  const exportBtn = $('exportBtn')
  const clearBtn = $('clearBtn')
  const savePortBtn = $('savePortBtn')
  const mitmToggle = $('mitmToggle')
  const revealCaBtn = $('revealCaBtn')

  if (toggleBtn) toggleBtn.addEventListener('click', toggleProxy)
  if (exportBtn) exportBtn.addEventListener('click', exportCSV)
  if (clearBtn) clearBtn.addEventListener('click', clearToday)
  if (savePortBtn) savePortBtn.addEventListener('click', savePort)
  if (mitmToggle) mitmToggle.addEventListener('change', toggleMitm)
  if (revealCaBtn) revealCaBtn.addEventListener('click', revealCA)
}

init()
