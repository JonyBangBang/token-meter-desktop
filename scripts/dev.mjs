/**
 * Dev script — 启动开发模式
 *
 * 1. Vite dev server (renderer HMR)
 * 2. esbuild watch (main + preload)
 * 3. Electron (loaded after Vite ready)
 */

import { spawn, execSync } from 'child_process'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '..')

// 先做一次初始构建
execSync(`node ${resolve(root, 'scripts/build.mjs')}`, {
  cwd: root,
  stdio: 'inherit'
})

// 启动 Vite dev server
const vite = spawn('npx', ['vite', '--config', resolve(root, 'vite.config.ts'), '--port', '5173'], {
  cwd: root,
  stdio: 'inherit',
  shell: true
})

// 启动 Electron (指向 Vite dev server)
setTimeout(() => {
  const electron = spawn('npx', ['electron', '.'], {
    cwd: root,
    stdio: 'inherit',
    shell: true,
    env: {
      ...process.env,
      ELECTRON_RENDERER_URL: 'http://localhost:5173'
    }
  })

  electron.on('close', () => {
    vite.kill()
    process.exit()
  })
}, 2000)
