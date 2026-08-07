/**
 * Build script — 构建 Electron 主进程、预加载脚本和渲染进程
 *
 *   node scripts/build.mjs
 *
 * 输出: out/main/, out/preload/, out/renderer/
 */

import { build } from 'vite'
import { build as esbuild } from 'esbuild'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import { mkdirSync } from 'fs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '..')

mkdirSync(resolve(root, 'out/main'), { recursive: true })
mkdirSync(resolve(root, 'out/preload'), { recursive: true })

// 1. 构建主进程
await esbuild({
  entryPoints: [resolve(root, 'src/main/index.ts')],
  outfile: resolve(root, 'out/main/index.js'),
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  external: ['electron', 'better-sqlite3'],
  sourcemap: false,
  minify: false
})

// 2. 构建预加载脚本
await esbuild({
  entryPoints: [resolve(root, 'src/preload/index.ts')],
  outfile: resolve(root, 'out/preload/index.js'),
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  external: ['electron'],
  sourcemap: false,
  minify: false
})

// 3. 构建渲染进程 (Vite)
await build({
  configFile: resolve(root, 'vite.config.ts')
})

console.log('✅ Build complete: out/main, out/preload, out/renderer')
