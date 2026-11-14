// check: oneoff owner=ux-login-onboarding-shot retire-after=never
// UX-fidelity-home-b CP5: shots of the profile chooser (Login.png), lock screen, and first-run onboarding (Onboarding.png).
// Run after `npm run build`: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-login-onboarding-shot.mjs
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const repo = process.cwd()
const dir = path.join(repo, 'planning', 'app', 'shots', 'fixtures')
mkdirSync(dir, { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (name, pass, detail) => console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
const data = path.join(tmpdir(), 'mm-h1', `login-${Date.now()}`)
mkdirSync(data, { recursive: true })
const port = 9395
const env = { ...process.env, MONTAGE_USER_DATA: data, MM_TEST_HOOKS: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: '1440x900' }
for (const k of ['MM_PROFILES_TEST', 'MM_PROFILES_ROOT', 'MM_TEST_OPEN_PATH']) delete env[k]
let child = null
const launch = () => { child = spawn(path.join(repo, 'node_modules', 'electron', 'dist', 'electron.exe'), ['.', `--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1'], { cwd: repo, env, stdio: 'ignore' }) }
const kill = () => { if (child) spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' }) }
const up = async () => { for (let i = 0; i < 60; i++) { try { if ((await ev('return typeof window.api?.getSettings')) === 'function') break } catch { /* not up */ } await wait(1000) } await wait(1500) }
setTimeout(() => { console.log('FAIL hard timeout'); kill(); process.exit(2) }, 150000).unref()

async function page() {
  const ts = await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(2000) })).json()
  return ts.find((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('#text-worker') && !/picker|#view|#popout/i.test(t.url))
}
async function cdp(fn) {
  const p = await page()
  if (!p) throw new Error('no window')
  const ws = new WebSocket(p.webSocketDebuggerUrl)
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('ws')) })
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
  try { return await fn(send) } finally { ws.close() }
}
const ev = (body) => cdp(async (send) => {
  const r = await send('Runtime.evaluate', { expression: `(async () => {\n${body}\n})()`, awaitPromise: true, returnByValue: true })
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text)
  return r.result?.result?.value
})
const shot = async (name) => {
  const f = path.join(dir, name)
  await cdp(async (send) => {
    await send('Page.enable'); await send('Emulation.setFocusEmulationEnabled', { enabled: true }); if (process.env.MM_TEST_WINDOW_MODE === 'foreground') await send('Page.bringToFront'); await wait(500)
    const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
    writeFileSync(f, Buffer.from(s.result.data, 'base64'))
  })
  log('shot ' + name, existsSync(f))
}

try {
  launch()
  await up()
  const onb = await ev(`return { dialog: !!document.querySelector('.modal, [role="dialog"]'), text: (document.querySelector('.modal, [role="dialog"]')?.innerText ?? document.body.innerText).slice(0, 200) }`)
  log('first-run onboarding visible', onb.dialog, onb)
  await shot('onboarding.png')
  // Close any start-up dialog, then lock with a PIN to show the lock screen.
  await ev(`for (let i = 0; i < 6; i++) { const b = [...document.querySelectorAll('.modal button, [role="dialog"] button')].find((x) => /^(Finish later|Skip|Not now|Close)/i.test(x.textContent.trim())); if (!b) break; b.click(); await new Promise((r) => setTimeout(r, 600)); } return 1`)
  await ev(`await window.api.security.setPrimary('', 'pin', '7391'); return 1`)
  await wait(1500)
  kill(); await wait(2500)
  launch(); await up()
  const chooser = await ev(`return { tile: !!document.querySelector('[data-tile="me"]'), text: document.body.innerText.slice(0, 160) }`)
  log('profile chooser visible', chooser.tile, chooser)
  await shot('login.png')
  await ev(`document.querySelector('[data-tile="me"]')?.click(); await new Promise((r) => setTimeout(r, 1200)); return 1`)
  const lock = await ev(`return document.body.innerText.slice(0, 200)`)
  log('lock screen visible', /unlock/i.test(lock), lock)
  await ev(`document.activeElement?.blur(); document.body.dispatchEvent(new MouseEvent('mousemove')); return 1`)
  await shot('lockscreen.png')
  await ev(`document.documentElement.dataset.theme = 'light'; return 1`)
  await shot('lockscreen-light.png')
  await ev(`document.documentElement.dataset.theme = 'dark'; document.documentElement.dataset.contrast = 'high'; return 1`)
  await shot('lockscreen-hc.png')
  await ev(`delete document.documentElement.dataset.contrast; document.querySelector('[data-action="home"]')?.click(); await new Promise((r) => setTimeout(r, 1000)); return 1`)
  await shot('login-after.png')
} catch (e) { console.log('FAIL', String(e?.stack ?? e)) }
kill()
process.exit(0)
