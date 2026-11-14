#!/usr/bin/env node
/**
 * `npm run build:public-safe`: electron-vite build with MM_BUILD_PROFILE=public-safe baked into the bundle
 * (electron.vite.config define), so harness checks can see release-build UI (Windows-encoder badge, LGPL notices)
 * without packaging. Run `npm run build` afterwards to go back to the private profile in out/.
 */
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const r = spawnSync('npx', ['electron-vite', 'build'], {
  cwd: root,
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, MM_BUILD_PROFILE: 'public-safe' }
})
process.exit(r.status ?? 1)
