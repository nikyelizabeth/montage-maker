// PQ-5 launch smoke for CI (Linux under xvfb-run). Starts the built app (out/main/index.js) on an isolated,
// throwaway data folder and passes if the process is still alive after LIVE_MS. An early exit or a crash
// before that fails the job. Needs `npm run build` first. Never touches the user's real data folders.
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const LIVE_MS = 20_000
const require = createRequire(import.meta.url)
const electronBin = require('electron') // the electron npm package exports the binary path when required from node
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const dataDir = mkdtempSync(path.join(tmpdir(), 'mm-ci-smoke-'))

const child = spawn(electronBin, ['--no-sandbox', '.'], {
  cwd: root,
  env: { ...process.env, MONTAGE_USER_DATA: dataDir },
  stdio: ['ignore', 'pipe', 'pipe'],
})
let output = ''
child.stdout.on('data', (d) => { output += d })
child.stderr.on('data', (d) => { output += d })

const finish = (code, message) => {
  rmSync(dataDir, { recursive: true, force: true })
  if (message) console.log(message)
  process.exit(code)
}

let exited = false
child.on('exit', (code, signal) => {
  exited = true
  finish(1, `launch smoke FAILED: app exited early (code ${code}, signal ${signal})\n${output.slice(-4000)}`)
})
child.on('error', (err) => finish(1, `launch smoke FAILED: ${err.message}`))

setTimeout(() => {
  if (exited) return
  child.kill('SIGTERM')
  finish(0, `launch smoke PASSED: app stayed up for ${LIVE_MS / 1000}s on isolated data`)
}, LIVE_MS)
