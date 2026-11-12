import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'

const channel = JSON.stringify(process.env['MM_CHANNEL'] === 'stable' ? 'stable' : 'dev')
// Distribution profile baked into the bundle (docs/legal/DISTRIBUTION-PROFILES.md); scripts/dist.mjs passes MM_BUILD_PROFILE.
const buildProfile = JSON.stringify(process.env['MM_BUILD_PROFILE'] === 'public-safe' ? 'public-safe' : 'private')

export default defineConfig({
  main: { define: { __MM_CHANNEL__: channel, __MM_BUILD_PROFILE__: buildProfile } },
  preload: {},
  renderer: {
    define: { __MM_CHANNEL__: channel, __MM_VERSION__: JSON.stringify(process.env['npm_package_version'] ?? ''), __MM_BUILD_PROFILE__: buildProfile },
    plugins: [react()]
  }
})
