import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'

const channel = JSON.stringify(process.env['MM_CHANNEL'] === 'stable' ? 'stable' : 'dev')

export default defineConfig({
  main: { define: { __MM_CHANNEL__: channel } },
  preload: {},
  renderer: {
    define: { __MM_CHANNEL__: channel, __MM_VERSION__: JSON.stringify(process.env['npm_package_version'] ?? '') },
    plugins: [react()]
  }
})
