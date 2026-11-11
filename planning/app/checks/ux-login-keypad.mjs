// UX-login-keypad-iphone-style: real picker process + real profile process (PIN lock), isolated data under %TEMP%\mm-lkp-*.
// Shots: picker (dark + light), username form, keypad after the pick (mirage + light, 1366x768 + 1920x1080), wrong PIN,
// in-session lock (tiles only) and the keypad after clicking the own tile. Run after `npm run build`:
//   node planning/app/checks/ux-login-keypad.mjs
import '../../../test/ts-hooks.mjs'
import { spawn, spawnSync, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'

const killOrphans = () => {
  try {
    const j = execFileSync('powershell', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'electron.exe' -and $_.CommandLine -like '*montage-maker-dev*--mm-*' } | ForEach-Object { $_.ProcessId }`], { encoding: 'utf8' })
    for (const pid of j.split(/\s+/).filter(Boolean)) spawnSync('taskkill', ['/PID', pid, '/T', '/F'], { stdio: 'ignore' })
  } catch { /* none */ }
}
killOrphans()
const { ProfileRegistry } = await import('../../../src/main/profileRegistry.ts')
const { writeAccountSettings } = await import('../../../src/main/accountSettings.ts')
const require = createRequire(import.meta.url)
const electron = require(path.resolve('node_modules/electron'))
const repo = path.resolve('.')
const root = path.join(os.tmpdir(), 'mm-lkp-' + Date.now())
for (const old of fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith('mm-lkp-') && path.join(os.tmpdir(), n) !== root)) { try { fs.rmSync(path.join(os.tmpdir(), old), { recursive: true, force: true }) } catch { /* in use */ } }
const regRoot = path.join(root, 'reg')
const fam = path.join(root, 'fam')
fs.mkdirSync(fam, { recursive: true })
const shots = path.resolve('planning/app/shots')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = []
const log = (name, pass, detail) => { out.push({ name, pass }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }

const reg = new ProfileRegistry(regRoot)
await reg.init()
const meLoc = path.join(root, 'data-me')
const annLoc = path.join(root, 'data-ann')
for (const d of [meLoc, annLoc]) fs.mkdirSync(d, { recursive: true })
const me = await reg.addVisible({ displayName: 'Nicole', location: meLoc, isAdmin: true })
await reg.addVisible({ displayName: 'Ann', location: annLoc, username: 'annlogin' })
await writeAccountSettings(regRoot, { selfSignup: false, guest: true })

const env = (size) => { const e = { ...process.env, MONTAGE_USER_DATA: fam, MM_PROFILES_ROOT: regRoot, MM_PROFILES_TEST: '1', MM_TEST_HOOKS: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: size }; delete e.ELECTRON_RUN_AS_NODE; return e }
const killTree = (pid) => spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' })
setTimeout(() => { console.log('FAIL hard timeout'); killOrphans(); process.exit(2) }, 420000).unref()

const portFile = (dir) => path.join(dir, 'DevToolsActivePort')
async function portOf(dir, ms = 60000) {
  const t = Date.now()
  while (Date.now() - t < ms) {
    try { const p = Number(fs.readFileSync(portFile(dir), 'utf8').split(/\r?\n/)[0]); if (p) return p } catch { /* not yet */ }
    await wait(500)
  }
  throw new Error('no devtools port in ' + dir)
}
const targets = async (port) => (await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(2000) })).json()).filter((t) => t.type === 'page' && !t.url.includes('#text-worker'))
function open(wsUrl) {
  const ws = new WebSocket(wsUrl)
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  const ready = new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('ws')) })
  const send = async (method, params = {}) => { await ready; return new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) }) }
  return { send, close: () => ws.close() }
}
async function withPage(port, fn) {
  const p = (await targets(port))[0]
  if (!p) throw new Error('no page on ' + port)
  const c = open(p.webSocketDebuggerUrl)
  try { return await fn(c.send) } finally { c.close() }
}
const evalIn = (port, body) => withPage(port, async (send) => {
  const r = await send('Runtime.evaluate', { expression: `(async () => {\n${body}\n})()`, awaitPromise: true, returnByValue: true })
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text)
  return r.result?.result?.value
})
const shot = (port, name, scheme) => withPage(port, async (send) => {
  await send('Page.enable')
  if (scheme) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] })
  await wait(500)
  const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
  const f = path.join(shots, `ux-login-keypad-${name}.png`)
  fs.writeFileSync(f, Buffer.from(s.result.data, 'base64'))
  return path.basename(f)
})
const clickSel = (port, selector) => withPage(port, async (send) => {
  const d = await send('DOM.getDocument', { depth: -1 })
  const q = await send('DOM.querySelector', { nodeId: d.result.root.nodeId, selector })
  if (!q.result?.nodeId) throw new Error('no ' + selector)
  await send('DOM.scrollIntoViewIfNeeded', { nodeId: q.result.nodeId })
  const b = await send('DOM.getBoxModel', { nodeId: q.result.nodeId })
  const [x1, y1, x2, , , y3] = b.result.model.content
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: (x1 + x2) / 2, y: (y1 + y3) / 2, button: 'left', clickCount: 1 })
})
const startProfile = (id, size) => spawn(electron, ['.', `--mm-profile=${id}`], { cwd: repo, env: env(size), stdio: 'ignore' })
const appUp = async (port) => { for (let i = 0; i < 60; i++) { try { if ((await evalIn(port, 'return typeof window.api?.getSettings')) === 'function') return } catch { /* not up */ } await wait(1000) } }
const setTheme = (port, theme) => evalIn(port, `const s = await window.api.getSettings(); await window.api.setSettings?.({ ...s, theme: '${theme}' }); document.documentElement.dataset.theme = '${theme === 'light' ? 'light' : 'dark'}'; return 1`).catch(() => 0)
const padInfo = (port) => evalIn(port, `const k = [...document.querySelectorAll('.keypad button')]; const r = k[0]?.getBoundingClientRect(); const cs = k[0] && getComputedStyle(k[0]); const card = document.querySelector('.login-card'); return { stage: document.querySelector('[data-login-stage]')?.dataset.loginStage ?? null, keys: k.length, round: !!r && Math.abs(r.width - r.height) < 1 && cs.borderRadius.includes('50%'), keyBg: cs?.backgroundColor ?? null, cardBg: card ? getComputedStyle(card).backgroundColor : null, dots: document.querySelectorAll('.pin-dots span').length, avatar: !!document.querySelector('.login-who .profile-avatar'), actions: [...document.querySelectorAll('.login-actions > *')].map((b) => b.tagName + ':' + b.textContent.trim()), bottom: Math.round(Math.max(...[...document.querySelectorAll('.login-actions > *')].map((b) => b.getBoundingClientRect().bottom))), h: innerHeight }`)

try {
  // 1) setup: a PIN on Nicole; then an in-session Lock (tiles first, keypad after the own tile).
  fs.rmSync(portFile(meLoc), { force: true })
  const setup = startProfile(me.id, '1366x768')
  const sp = await portOf(meLoc)
  await appUp(sp)
  await wait(1500)
  await evalIn(sp, `for (let i = 0; i < 6; i++) { const b = [...document.querySelectorAll('.modal button, [role="dialog"] button')].find((x) => /^(Finish later|Skip|Not now|Close)/i.test(x.textContent.trim())); if (!b) break; b.click(); await new Promise((r) => setTimeout(r, 600)); } return 1`)
  await evalIn(sp, `await window.api.profile.set({ displayName: 'Nicole', autoOpen: false }); return await window.api.security.setPrimary('', 'pin', '7391')`).then((r) => console.log('setPrimary:', JSON.stringify(r)))
  await wait(1500)
  await evalIn(sp, `await window.api.security.lock(); return 1`)
  await wait(2500)
  const tiles = await evalIn(sp, `return { stage: document.querySelector('[data-login-stage]')?.dataset.loginStage ?? null, keypad: !!document.querySelector('.keypad'), tiles: document.querySelectorAll('.login-profile').length }`)
  log('in-session lock: profile tiles only, no keypad', tiles.stage === 'tiles' && !tiles.keypad && tiles.tiles >= 2, { ...tiles, shot: await shot(sp, 'in-session-tiles-mirage-1366') })
  await clickSel(sp, '[data-tile="me"]')
  await wait(800)
  const after = await padInfo(sp)
  log('in-session lock: clicking the own tile shows the keypad', after.stage === 'pad' && after.keys === 12, { ...after, shot: await shot(sp, 'in-session-pad-mirage-1366') })
  killTree(setup.pid); killOrphans(); await wait(3000)

  // 2) the launch picker (tiles only + username button), dark and light; then the username form.
  const pickerDir = path.join(regRoot, 'picker-data')
  fs.mkdirSync(pickerDir, { recursive: true })
  fs.rmSync(portFile(pickerDir), { force: true })
  const picker = spawn(electron, ['.', '--mm-picker'], { cwd: repo, env: env('1366x768'), stdio: 'ignore' })
  const pp = await portOf(pickerDir)
  await wait(2500)
  const ph = await evalIn(pp, `const b = document.getElementById('user-sign-in'); return { tiles: document.querySelectorAll('a.tile').length, user: b?.textContent ?? null, visible: !!b && b.getBoundingClientRect().bottom <= innerHeight, h: innerHeight, pin: !!document.querySelector('input[type=password], .keypad') }`)
  const s1 = await shot(pp, 'picker-mirage-1366', 'dark')
  const s2 = await shot(pp, 'picker-light-1366', 'light')
  log('launch picker: tiles only, no keypad, "Sign in with username and password" button', ph.tiles >= 3 && !ph.pin && ph.visible && ph.user === 'Sign in with username and password', { ...ph, shots: [s1, s2] })
  await clickSel(pp, '#user-sign-in')
  let form = null
  for (let i = 0; i < 10; i++) {
    await wait(700)
    form = await evalIn(pp, `return { url: location.href.slice(0, 40), h1: document.querySelector('h1')?.textContent ?? null, fields: document.querySelectorAll('input').length }`).catch((e) => ({ err: String(e).slice(0, 120) }))
    if (form?.fields === 2) break
  }
  const s3 = await shot(pp, 'user-form-mirage-1366', 'dark')
  const s4 = await shot(pp, 'user-form-light-1366', 'light')
  log('username button opens the username + password form', form.h1 === 'Sign in with username and password' && form.fields === 2, { ...form, shots: [s3, s4] })
  killTree(picker.pid); killOrphans(); await wait(3000)

  // 3) the screen after a profile click (first unlock), mirage + light, two sizes; wrong PIN shakes the dots.
  for (const size of ['1366x768', '1920x1080']) {
    for (const theme of ['dark', 'light']) {
      fs.rmSync(portFile(meLoc), { force: true })
      const prof = startProfile(me.id, size)
      const cp = await portOf(meLoc)
      await appUp(cp)
      await wait(2500)
      if (theme === 'light') { await evalIn(cp, `document.documentElement.dataset.theme = 'light'; return 1`); await wait(400) }
      await evalIn(cp, `const k = (d) => document.querySelector('.keypad button[data-key="' + d + '"]').click(); k('7'); k('3'); return 1`)
      await wait(300)
      const info = await padInfo(cp)
      const label = `${theme === 'dark' ? 'mirage' : 'light'}-${size.split('x')[0]}`
      const s = await shot(cp, `pad-${label}`)
      log(`after pick (${label}): round keys, no card behind, avatar, dots, pill <button>s, all inside the window`, info.stage === 'pad' && info.keys === 12 && info.round && /rgba\(0, 0, 0, 0\)|transparent/.test(info.cardBg ?? '') && info.avatar && info.dots >= 4 && info.actions.length >= 2 && info.actions.every((a) => a.startsWith('BUTTON:')) && info.bottom <= info.h, { ...info, shot: s })
      if (size === '1366x768') {
        // A wrong four-digit PIN (one counted attempt in this throw-away profile).
        await evalIn(cp, `const k = (d) => document.querySelector('.keypad button[data-key="' + d + '"]').click(); k('1'); k('1'); return 1`)
        await wait(100)
        await evalIn(cp, `document.querySelector('.keypad button[data-key="enter"]').click(); return 1`).catch(() => 0)
        await wait(120)
        const wrong = await evalIn(cp, `return { shake: !!document.querySelector('.primary-unlock.shake'), msg: document.querySelector('.lock-error.pin-message')?.textContent ?? '' }`)
        const sw = await shot(cp, `wrong-${label}`)
        log(`wrong PIN (${label}): dots shake and the message shows`, wrong.shake && /Wrong PIN/.test(wrong.msg), { ...wrong, shot: sw })
      }
      killTree(prof.pid); killOrphans(); await wait(2500)
    }
  }
} catch (e) { log('harness error', false, String(e?.stack ?? e)) }
killOrphans()
const failed = out.filter((o) => !o.pass).length
console.log(failed ? `RESULT: ${failed} FAILED of ${out.length}` : `RESULT: all ${out.length} passed`)
process.exit(failed ? 1 : 0)
