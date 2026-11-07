// bench:coldstart - time process start -> first window ready of the built app (fresh isolated data under %TEMP%).
// Usage: npm run bench:coldstart -- [--label cold|warm-cache] [--port 9471]
// Needs `npm run build` first. Writes docs/benchmarks/coldstart-latest.json (adds boot time, Windows only).
// The lane A runner calls it once after each Windows restart (label "cold"); a manual run is labelled "warm-cache".
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = process.argv.slice(2)
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d }
const label = opt('--label', 'warm-cache')
const port = Number(opt('--port', '9471'))
const exe = path.join(root, 'node_modules', 'electron', 'dist', 'electron.exe')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

function bootTime() {
  const r = spawnSync('powershell', ['-NoProfile', '-Command', '(Get-CimInstance Win32_OperatingSystem).LastBootUpTime.ToUniversalTime().ToString("o")'], { encoding: 'utf8' })
  return r.stdout?.trim() || null
}

async function ready(t0) {
  for (let i = 0; i < 1200; i++) {
    try {
      const ts = await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(1000) })).json()
      const p = ts.find((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('text-worker'))
      if (p) {
        const ws = new WebSocket(p.webSocketDebuggerUrl)
        await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej })
        const ok = await new Promise((resolve) => {
          ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id === 1) resolve(m.result?.result?.value) }
          ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: "typeof window.api?.getSettings === 'function' && document.body.innerText.length > 20", returnByValue: true } }))
        })
        ws.close()
        if (ok) return Math.round(performance.now() - t0)
      }
    } catch { /* not up yet */ }
    await wait(50)
  }
  throw new Error('app did not become ready')
}

if (!fs.existsSync(path.join(root, 'out', 'main', 'index.js'))) { console.error('run npm run build first'); process.exit(2) }
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-coldstart-'))
const env = { ...process.env, MONTAGE_USER_DATA: data, MM_DATA: data, MM_TEST_HOOKS: '1' }
const t0 = performance.now()
const child = spawn(exe, ['.', `--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1'], { cwd: root, env, stdio: 'ignore' })
const out = { measuredAt: new Date().toISOString(), label, bootTime: bootTime(), runs: 1, startToWindowReadyMs: null }
try {
  out.startToWindowReadyMs = await ready(t0)
} catch (e) { out.error = String(e.message ?? e) } finally {
  spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  await wait(1500)
  try { fs.rmSync(data, { recursive: true, force: true }) } catch { /* temp only */ }
}
fs.writeFileSync(path.join(root, 'docs', 'benchmarks', 'coldstart-latest.json'), JSON.stringify(out, null, 2) + '\n')
console.log(JSON.stringify(out))
process.exitCode = out.error ? 1 : 0
