// check: oneoff owner=ux-splash-shot retire-after=never
// UX-first-run-dialogs-and-splash cp4 evidence: a REAL (non-test-hooks) start with isolated data; captures the splash window and times start-up.
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-splash-shot.mjs
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const repo = process.cwd()
const shots = path.join(repo, 'planning', 'app', 'shots')
mkdirSync(shots, { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const exe = path.join(repo, 'node_modules', 'electron', 'dist', 'electron.exe')
const port = 9398
const out = { splash: null, splashSeenMs: null, editorSeenMs: null, notes: [] }

const killAll = () => spawnSync('taskkill', ['/IM', 'electron.exe', '/F', '/T'], { stdio: 'ignore' })
// Hard overall limit: never hang the harness.
setTimeout(() => { console.log(JSON.stringify({ ...out, notes: [...out.notes, 'hard timeout'] }, null, 1)); killAll(); process.exit(2) }, 120000).unref()

const limit = (p, ms, what) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error(`${what} timed out`)), ms))])

async function capture(t, file) {
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  try {
    await limit(new Promise((r, j) => { ws.onopen = r; ws.onerror = j }), 5000, 'ws open')
    const r = await limit(new Promise((resolve) => {
      ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id === 1) resolve(m) }
      ws.send(JSON.stringify({ id: 2, method: 'Page.enable' }))
      if (process.env.MM_TEST_WINDOW_MODE === 'foreground') ws.send(JSON.stringify({ id: 3, method: 'Page.bringToFront' }))
      ws.send(JSON.stringify({ id: 1, method: 'Page.captureScreenshot', params: { format: 'png', fromSurface: false } }))
    }), 8000, 'screenshot')
    writeFileSync(file, Buffer.from(r.result.data, 'base64'))
  } finally { try { ws.close() } catch { /* ignore */ } }
}

for (const run of [1, 2]) {
  const data = path.join(tmpdir(), 'mm-h1', `splash-${Date.now()}`)
  mkdirSync(data, { recursive: true })
  const env = { ...process.env, MONTAGE_USER_DATA: data }
  for (const k of ['MM_TEST_HOOKS', 'MM_TEST_WINDOW_SIZE', 'MM_TEST_OPEN_PATH']) delete env[k]
  const t0 = Date.now()
  const child = spawn(exe, ['.', `--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1'], { cwd: repo, env, stdio: 'ignore' })
  let splashAt = null
  let editorAt = null
  while (Date.now() - t0 < 30000 && editorAt === null) {
    try {
      const ts = await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(1500) })).json()
      const pages = ts.filter((t) => t.type === 'page')
      const sp = pages.find((t) => t.url.startsWith('data:'))
      if (sp && splashAt === null) {
        splashAt = Date.now() - t0
        if (run === 1) {
          try { await capture(sp, path.join(shots, 'splash.png')); out.splash = path.join(shots, 'splash.png') } catch (e) { out.notes.push(String(e.message || e)) }
        }
      }
      if (pages.some((t) => t.url.startsWith('file:'))) editorAt = Date.now() - t0
    } catch { /* not up yet */ }
    await wait(40)
  }
  out[`run${run}`] = { splashSeenMs: splashAt, editorTargetMs: editorAt }
  spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  await wait(2000)
}
console.log(JSON.stringify(out, null, 1))
