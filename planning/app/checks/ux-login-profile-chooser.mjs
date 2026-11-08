// UX-login-profile-chooser: the lock screen in a real PROFILE process with 4 visible profiles + 1 hidden one.
// Run after `npm run build`: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-login-profile-chooser.mjs
// Isolated folders under %TEMP%\mm-lpc only.
import '../../../test/ts-hooks.mjs'
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'

const { ProfileRegistry } = await import('../../../src/main/profileRegistry.ts')
const { writePrivacy } = await import('../../../src/main/profilePrivacy.ts')
const { hiddenPrivacy } = await import('../../../src/shared/privacy.ts')
const require = createRequire(import.meta.url)
const electron = require(path.resolve('node_modules/electron'))
const repo = path.resolve('.')
const root = path.join(os.tmpdir(), 'mm-lpc')
fs.rmSync(root, { recursive: true, force: true })
const regRoot = path.join(root, 'reg')
const fam = path.join(root, 'fam')
fs.mkdirSync(fam, { recursive: true })
const dir = path.join(repo, 'planning', 'app', 'shots', 'fixtures')
fs.mkdirSync(dir, { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (name, pass, detail) => console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))

const reg = new ProfileRegistry(regRoot)
await reg.init()
const locs = {}
for (const n of ['me', 'ann', 'ben', 'cy']) { locs[n] = path.join(root, 'data-' + n); fs.mkdirSync(locs[n], { recursive: true }) }
const me = await reg.addVisible({ displayName: 'Nick', location: locs.me, isAdmin: true })
await reg.addVisible({ displayName: 'Ann', location: locs.ann, username: 'annlogin' })
await reg.addVisible({ displayName: 'Ben', location: locs.ben, username: 'benlogin' })
await reg.addVisible({ displayName: 'Cy Unlisted', location: locs.cy, username: 'cylogin', visibility: 'unlisted' })
const hidId = 'c0ffee0123456789'
const hidLoc = path.join(regRoot, hidId)
fs.mkdirSync(hidLoc, { recursive: true })
await writePrivacy(hidLoc, { ...hiddenPrivacy(), hidden: true })
const h = await reg.createHidden('quux_login', 'p4ssw0rd-quux!', { displayName: 'Zebulon Quux', location: hidLoc, id: hidId })
h.zero()

let child = null
const launch = () => {
  const env = { ...process.env, MONTAGE_USER_DATA: fam, MM_PROFILES_ROOT: regRoot, MM_PROFILES_TEST: '1', MM_TEST_HOOKS: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: '1440x900' }
  delete env.ELECTRON_RUN_AS_NODE
  fs.rmSync(path.join(locs.me, 'DevToolsActivePort'), { force: true })
  child = spawn(electron, ['.', `--mm-profile=${me.id}`], { cwd: repo, env, stdio: 'ignore' })
}
const kill = () => { if (child) spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' }) }
setTimeout(() => { console.log('FAIL hard timeout'); kill(); process.exit(2) }, 170000).unref()
const portOf = async () => {
  for (let i = 0; i < 60; i++) {
    try { const p = Number(fs.readFileSync(path.join(locs.me, 'DevToolsActivePort'), 'utf8').split(/\r?\n/)[0]); if (p) return p } catch { /* not yet */ }
    await wait(1000)
  }
  throw new Error('no devtools port')
}
let port = 0
async function cdp(fn) {
  const ts = await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(2000) })).json()
  const p = ts.find((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('#text-worker') && !/#view|#popout/i.test(t.url))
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
const key = (k, code, vk) => cdp(async (send) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: vk }) })
const up = async () => {
  port = await portOf()
  for (let i = 0; i < 60; i++) { try { if ((await ev('return typeof window.api?.getSettings')) === 'function') break } catch { /* not up */ } await wait(1000) }
  await wait(1500)
}
const shot = async (name) => {
  const f = path.join(dir, name)
  await cdp(async (send) => {
    await send('Page.enable'); await send('Emulation.setFocusEmulationEnabled', { enabled: true }); await send('Page.bringToFront'); await wait(500)
    const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
    fs.writeFileSync(f, Buffer.from(s.result.data, 'base64'))
  })
  log('shot ' + name, fs.existsSync(f))
}

try {
  launch(); await up()
  await ev(`for (let i = 0; i < 6; i++) { const b = [...document.querySelectorAll('.modal button, [role="dialog"] button')].find((x) => /^(Finish later|Skip|Not now|Close)/i.test(x.textContent.trim())); if (!b) break; b.click(); await new Promise((r) => setTimeout(r, 600)); } return 1`)
  await ev(`await window.api.security.setPrimary('', 'pin', '7391'); return 1`)
  await wait(1500)
  kill(); await wait(2500)
  launch(); await up()
  await ev(`document.querySelector('[data-tile="me"]')?.click(); await new Promise((r) => setTimeout(r, 1200)); return 1`)
  const info = await ev(`return { tiles: [...document.querySelectorAll('.login-profile')].map((b) => b.innerText.replace(/\\s+/g, ' ')), me: document.querySelectorAll('[data-tile="me"]').length, text: document.body.innerText }`)
  log('lock screen shows 3 listed tiles (Nick, Ann, Ben)', info.tiles.length === 3, info.tiles)
  log('unlisted and hidden profiles are not shown', !/Cy Unlisted|Zebulon|Quux/.test(info.text))
  log('own tile selected and unlock card present', info.me === 1 && /unlock \S+/i.test(info.text), info.text.slice(0, 200))
  await ev(`document.querySelector('[data-tile="me"]').focus(); return 1`)
  await key('ArrowRight', 'ArrowRight', 39)
  const f1 = await ev(`return document.activeElement?.innerText?.replace(/\\s+/g, ' ')`)
  log('ArrowRight moves focus to the next tile', /Ann|Ben/.test(f1 ?? ''), f1)
  await key('Escape', 'Escape', 27)
  const f2 = await ev(`return document.activeElement?.getAttribute('data-tile')`)
  log('Esc returns focus to own tile', f2 === 'me', f2)
  await ev(`document.activeElement?.blur(); document.body.dispatchEvent(new MouseEvent('mousemove')); return 1`)
  await shot('login-chooser.png')
  await ev(`document.documentElement.dataset.theme = 'light'; return 1`)
  await shot('login-chooser-light.png')
  await ev(`document.documentElement.dataset.theme = 'dark'; document.documentElement.dataset.contrast = 'high'; return 1`)
  await shot('login-chooser-hc.png')
} catch (e) { console.log('FAIL', String(e?.stack ?? e)) }
kill()
process.exit(0)
