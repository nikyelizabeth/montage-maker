// UX-onboarding-6-steps-b CP1: walks the 6 onboarding steps, one shot each; on Look picks Light then High contrast and checks the saved appearance.
// Run after `npm run build`: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-onboarding-steps-shot.mjs
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const repo = process.cwd()
const dir = path.join(repo, 'planning', 'app', 'shots')
mkdirSync(dir, { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (name, pass, detail) => console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
const data = path.join(tmpdir(), 'mm-h1', `onb-${Date.now()}`)
mkdirSync(data, { recursive: true })
const port = 9396
const env = { ...process.env, MONTAGE_USER_DATA: data, MM_TEST_HOOKS: '1', MM_TEST_WINDOW_SIZE: process.env.MM_SHOT_SIZE ?? '1366x768' }
for (const k of ['MM_PROFILES_TEST', 'MM_PROFILES_ROOT', 'MM_TEST_OPEN_PATH']) delete env[k]
let child = null
const kill = () => { if (child) spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' }) }
setTimeout(() => { console.log('FAIL hard timeout'); kill(); process.exit(2) }, 170000).unref()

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
    await send('Page.enable'); await send('Emulation.setFocusEmulationEnabled', { enabled: true }); await send('Page.bringToFront'); await wait(500)
    const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
    writeFileSync(f, Buffer.from(s.result.data, 'base64'))
  })
  log('shot ' + name, existsSync(f))
}
const click = (re) => ev(`const b = [...document.querySelectorAll('.onb-screen button')].find((x) => ${re}.test(x.textContent.trim()) && !x.disabled); if (b) b.click(); await new Promise((r) => setTimeout(r, 700)); return !!b`)
const active = () => ev(`return document.querySelector('.onb-dots li.active')?.textContent.trim() ?? null`)

try {
  child = spawn(path.join(repo, 'node_modules', 'electron', 'dist', 'electron.exe'), ['.', `--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1'], { cwd: repo, env, stdio: 'ignore' })
  for (let i = 0; i < 60; i++) { try { if ((await ev('return typeof window.api?.getSettings')) === 'function') break } catch { /* not up */ } await wait(1000) }
  await wait(1500)
  const labels = await ev(`return [...document.querySelectorAll('.onb-dots li')].map((l) => l.textContent.trim())`)
  log('6 steps listed', labels.length === 6, labels)
  for (let i = 0; i < labels.length; i++) {
    const cur = await active()
    log(`step ${i + 1} active`, cur === labels[i], { cur, want: labels[i] })
    const slug = labels[i].toLowerCase().replace(/[^a-z0-9]+/g, '-')
    if (/profile/i.test(labels[i])) {
      // a name is required to leave the Profile step
      await ev(`const el = document.querySelector('.setup-body input:not([type=checkbox]):not([type=radio])'); if (el && el.value !== 'Tester') { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, 'Tester'); el.dispatchEvent(new Event('input', { bubbles: true })) } return 1`)
    }
    if (/look/i.test(labels[i])) {
      await ev(`document.querySelector('[data-theme-preview="light"]')?.click(); await new Promise((r) => setTimeout(r, 800)); return 1`)
      const s1 = await ev(`return (await window.api.getSettings()).ui?.appearance ?? null`)
      log('Light saved at once', s1?.theme === 'light', s1)
      await shot(`onboarding-step${i + 1}-${slug}-light.png`)
      await ev(`document.querySelector('[data-testid="setup-high-contrast"]')?.click(); await new Promise((r) => setTimeout(r, 800)); return 1`)
      const s2 = await ev(`return (await window.api.getSettings()).ui?.appearance ?? null`)
      log('High contrast saved at once', s2?.highContrast === true && s2?.theme === 'light', s2)
    }
    await shot(`onboarding-step${i + 1}-${slug}.png`)
    if (i < labels.length - 1) {
      const ok = await click('/^Continue$/')
      log(`Continue on step ${i + 1}`, ok)
    }
  }
  const btns = await ev(`return [...document.querySelectorAll('.onb-screen .onb-actions button')].map((b) => b.textContent.trim())`)
  log('last step has Back, Finish later, Finish', ['Back', 'Finish later'].every((t) => btns.includes(t)) && btns.some((t) => /^Finish/.test(t) && t !== 'Finish later'), btns)
} catch (e) { console.log('FAIL', String(e?.stack ?? e)) }
kill()
process.exit(0)
