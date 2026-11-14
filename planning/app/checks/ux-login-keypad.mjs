// check: oneoff owner=ux-login-keypad retire-after=never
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
setTimeout(() => { console.log('FAIL hard timeout'); killOrphans(); process.exit(2) }, 580000).unref()

const portFile = (dir) => path.join(dir, 'DevToolsActivePort')
async function portOf(dir, ms = 60000) {
  const t = Date.now()
  while (Date.now() - t < ms) {
    try { const p = Number(fs.readFileSync(portFile(dir), 'utf8').split(/\r?\n/)[0]); if (p) return p } catch { /* not yet */ }
    await wait(500)
  }
  throw new Error('no devtools port in ' + dir)
}
const targets = async (port) => (await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(2000) })).json()).filter((t) => t.type === 'page' && !t.url.includes('#text-worker') && !/^https?:/.test(t.url)) // app pages only (the Browser's web pages are targets too)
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
const appUp = async (port) => { for (let i = 0; i < 60; i++) { try { if ((await evalIn(port, 'return typeof window.api?.getSettings')) === 'function') return } catch { /* not up */ } await wait(1000) } console.log('app not up; pages:', JSON.stringify((await targets(port)).map((t) => t.url.slice(0, 120)))) }
const setTheme = (port, theme) => evalIn(port, `const s = await window.api.getSettings(); await window.api.setSettings?.({ ...s, theme: '${theme}' }); document.documentElement.dataset.theme = '${theme === 'light' ? 'light' : 'dark'}'; return 1`).catch(() => 0)
const padInfo = (port) => evalIn(port, `const k = [...document.querySelectorAll('.keypad button')]; const r = k[0]?.getBoundingClientRect(); const cs = k[0] && getComputedStyle(k[0]); const card = document.querySelector('.login-card'); return { stage: document.querySelector('[data-login-stage]')?.dataset.loginStage ?? null, keys: k.length, round: !!r && Math.abs(r.width - r.height) < 1 && cs.borderRadius.includes('50%'), keyBg: cs?.backgroundColor ?? null, cardBg: card ? getComputedStyle(card).backgroundColor : null, dots: document.querySelectorAll('.pin-dots span').length, avatar: !!document.querySelector('.login-who .profile-avatar'), actions: [...document.querySelectorAll('.login-actions > *')].map((b) => b.tagName + ':' + b.textContent.trim()), bottom: Math.round(Math.max(...[...document.querySelectorAll('.login-actions > *')].map((b) => b.getBoundingClientRect().bottom))), h: innerHeight }`)
const THEME_SET = {
  mirage: '',
  light: `document.documentElement.dataset.theme = 'light';`,
  hc: `document.documentElement.dataset.contrast = 'high';`,
  pink: `document.documentElement.dataset.skin = 'pink';`,
  gray: `document.documentElement.dataset.skin = 'gray';`,
  studio: `document.documentElement.dataset.skin = 'studio';`,
  hardware: `document.documentElement.dataset.skin = 'hardware';`
}
const key = (port, type, k, code, vk, modifiers = 0) => withPage(port, (send) => send('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: vk, modifiers }))
const ringOf = (port) => evalIn(port, `const d = document.querySelector('.pin-dots'); const cs = d && getComputedStyle(d); return { ring: !!cs && cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0, kbd: document.querySelector('form.pin-entry')?.dataset.kbdFocus ?? null, focus: document.activeElement?.getAttribute('aria-label') ?? null }`)
// Polls until the reply to the wrong try is shown (up to 5 s), so the shot is taken with the message on screen.
const wrongInfo = (port) => evalIn(port, `let shake = false; for (let i = 0; i < 100; i++) { shake = shake || !!document.querySelector('.primary-unlock.shake'); if (document.querySelector('.lock-error.pin-message')?.textContent) break; await new Promise((s) => setTimeout(s, 50)) } const m = document.querySelector('.lock-error.pin-message'); const d = document.querySelector('.pin-dots').getBoundingClientRect(); const k = document.querySelector('.keypad').getBoundingClientRect(); const r = m?.getBoundingClientRect(); return { shake: shake || !!document.querySelector('.primary-unlock.shake'), msg: m?.textContent ?? '', between: !!r && r.top >= d.bottom - 1 && r.bottom <= k.top + 1 }`)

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
  // UX-login-keypad-auto-unlock-setting: the pad/wrong-PIN shots below press ✓ after 4 digits, so they run with auto-unlock
  // OFF; the ON and OFF behaviour is checked explicitly at the end of this step.
  const st0 = await evalIn(sp, `const s = await window.api.security.get(); return { pinLength: s.pinLength ?? null, auto: s.autoUnlockPin }`)
  log('PIN length stored at setup, auto-unlock on by default', st0.pinLength === 4 && st0.auto === true, st0)
  await evalIn(sp, `const s = await window.api.security.get(); await window.api.security.setOptions({ ...s, autoUnlockPin: false }); return 1`)
  await wait(500)
  await evalIn(sp, `await window.api.security.lock(); return 1`)
  await wait(2500)
  const tiles = await evalIn(sp, `return { stage: document.querySelector('[data-login-stage]')?.dataset.loginStage ?? null, keypad: !!document.querySelector('.keypad'), tiles: document.querySelectorAll('.login-profile').length }`)
  log('in-session lock: profile tiles only, no keypad', tiles.stage === 'tiles' && !tiles.keypad && tiles.tiles >= 2, { ...tiles, shot: await shot(sp, 'in-session-tiles-mirage-1366') })
  await clickSel(sp, '[data-tile="me"]')
  await wait(800)
  const after = await padInfo(sp)
  log('in-session lock: clicking the own tile shows the keypad', after.stage === 'pad' && after.keys === 12, { ...after, shot: await shot(sp, 'in-session-pad-mirage-1366') })
  // All-themes gate: the same keypad (in-session lock -> own tile) in every other theme, pad with 2 digits and wrong PIN.
  // Done in this process because the correct PIN unlocks here (resetting the attempt counter after each wrong try).
  await evalIn(sp, `await window.api.security.unlock('primary', '7391'); return 1`)
  await wait(1500)
  for (const theme of ['hc', 'pink', 'gray', 'studio', 'hardware']) {
    const label = `${theme}-1366`
    await evalIn(sp, `const d = document.documentElement.dataset; delete d.skin; delete d.contrast; d.theme = 'dark'; ${THEME_SET[theme]} await window.api.security.lock(); return 1`)
    await wait(2000)
    await clickSel(sp, '[data-tile="me"]')
    await wait(800)
    await clickSel(sp, '.keypad button[data-key="7"]')
    await clickSel(sp, '.keypad button[data-key="3"]')
    await wait(300)
    const info = await padInfo(sp)
    const ring = await ringOf(sp)
    log(`pad (${label}): keypad, dots, pills inside the window; no ring after mouse use`, info.stage === 'pad' && info.keys === 12 && info.round && info.dots >= 4 && info.bottom <= info.h && !ring.ring, { ...info, ...ring, shot: await shot(sp, `pad-${label}`) })
    await evalIn(sp, `const k = (d) => document.querySelector('.keypad button[data-key="' + d + '"]').click(); k('1'); k('1'); return 1`)
    await wait(150)
    await evalIn(sp, `document.querySelector('.keypad button[data-key="enter"]').click(); return 1`).catch(() => 0)
    const wrong = await wrongInfo(sp)
    log(`wrong PIN (${label}): message between the dots and the keypad`, wrong.shake && /Wrong PIN/.test(wrong.msg) && wrong.between, { ...wrong, shot: await shot(sp, `wrong-${label}`) })
    const r = await evalIn(sp, `return await window.api.security.unlock('primary', '7391')`)
    if (!r?.ok) console.log('  correct PIN refused:', JSON.stringify(r))
    await wait(1500)
  }
  // Auto-unlock ON / OFF with real mouse presses on the keypad (never ✓ in the ON run).
  {
    const d = `const d = document.documentElement.dataset; delete d.skin; delete d.contrast; d.theme = 'dark';`
    const lockedNow = () => evalIn(sp, `return (await window.api.security.get()).locked`)
    const press = async (pin) => { for (const c of pin) { await clickSel(sp, `.keypad button[data-key="${c}"]`); await wait(120) } }
    // ON
    await evalIn(sp, `${d} const s = await window.api.security.get(); await window.api.security.setOptions({ ...s, autoUnlockPin: true }); await window.api.security.lock(); return 1`)
    await wait(2000)
    await clickSel(sp, '[data-tile="me"]')
    await wait(800)
    const onPad = await evalIn(sp, `return { enter: !!document.querySelector('.keypad button[data-key="enter"]'), dots: document.querySelectorAll('.pin-dots span').length }`)
    await press('739')
    const s3 = await shot(sp, 'auto-on-3digits-mirage-1366')
    const before = await lockedNow()
    await press('1')
    let unlockedOn = false
    for (let i = 0; i < 30 && !unlockedOn; i++) { await wait(200); unlockedOn = (await lockedNow()) === false }
    log('auto-unlock ON: 4 mouse presses unlock without ✓ (✓ still shown, 4 dots)', onPad.enter && onPad.dots === 4 && before === true && unlockedOn, { ...onPad, before, unlockedOn, shot: s3 })
    await wait(1000)
    // OFF
    await evalIn(sp, `${d} const s = await window.api.security.get(); await window.api.security.setOptions({ ...s, autoUnlockPin: false }); await window.api.security.lock(); return 1`)
    await wait(2000)
    await clickSel(sp, '[data-tile="me"]')
    await wait(800)
    await press('7391')
    await wait(1500)
    const offInfo = await evalIn(sp, `return { locked: (await window.api.security.get()).locked, filled: document.querySelectorAll('.pin-dots span.filled').length, enter: !!document.querySelector('.keypad button[data-key="enter"]') }`)
    const s4 = await shot(sp, 'auto-off-full-mirage-1366')
    await clickSel(sp, '.keypad button[data-key="enter"]')
    let unlockedOff = false
    for (let i = 0; i < 30 && !unlockedOff; i++) { await wait(200); unlockedOff = (await lockedNow()) === false }
    log('auto-unlock OFF: full PIN stays on the pad until ✓; ✓ unlocks', offInfo.locked === true && offInfo.filled === 4 && offInfo.enter && unlockedOff, { ...offInfo, unlockedOff, shot: s4 })
  }
  // UIREVIEW-UX-login-keypad-auto-unlock-setting: Settings › Security › Lock tab with the "PIN keypad" switch row
  // (default ON), Mirage / Light / High contrast at 1366x768. In Mirage the switch is clicked once (OFF) and back (ON).
  {
    await evalIn(sp, `const s = await window.api.security.get(); await window.api.security.setOptions({ ...s, autoUnlockPin: true }); return 1`)
    await wait(500)
    // First-run "What should we call you?" prompt of the throw-away profile: answer it so it does not cover the dialog.
    await evalIn(sp, `for (let n = 0; n < 3; n++) { const c = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Continue'); if (!c) break; const i = c.closest('[role=dialog], .modal, dialog')?.querySelector('input'); if (i) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'Nicole'); i.dispatchEvent(new Event('input', { bubbles: true })) } await new Promise((r) => setTimeout(r, 150)); c.click(); await new Promise((r) => setTimeout(r, 600)) } return 1`)
    await wait(500)
    for (const theme of ['mirage', 'light', 'hc', 'pink', 'gray', 'studio', 'hardware']) {
      await evalIn(sp, `const d = document.documentElement.dataset; delete d.skin; delete d.contrast; d.theme = 'dark'; ${THEME_SET[theme]} window.dispatchEvent(new CustomEvent('mm-open-security', { detail: 'browser' })); return 1`)
      await wait(1200)
      await evalIn(sp, `const b = [...document.querySelectorAll('.security .tabs button')].find((x) => x.textContent.trim() === 'Lock'); b?.click(); return !!b`)
      await wait(600)
      // Gated settings: unlock them with the PIN (same as a user would).
      await evalIn(sp, `const i = document.querySelector('.security form.security-form input[aria-label="PIN or password"]'); if (!i) return 0; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, '7391'); i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 100)); i.form.requestSubmit(); return 1`)
      await wait(1000)
      const sw = `document.querySelector('[data-testid="auto-unlock-pin"]')`
      await evalIn(sp, `${sw}?.scrollIntoView({ block: 'center' }); return 1`)
      await wait(400)
      const info = await evalIn(sp, `const e = ${sw}; const inp = e && (e.matches('input,button,[role=switch]') ? e : e.querySelector('input,button,[role=switch]')); const r = e?.getBoundingClientRect(); const dlg = document.querySelector('.security')?.closest('[role=dialog], .modal, dialog')?.getBoundingClientRect(); const hs = [...document.querySelectorAll('.security h3')].map((h) => h.textContent.trim()); return { found: !!e, text: e?.closest('.ui-field')?.textContent.trim() ?? null, title: e?.getAttribute('title') ?? e?.closest('[title]')?.getAttribute('title') ?? null, role: inp?.getAttribute('role') ?? inp?.type ?? null, checked: inp ? (inp.getAttribute('aria-checked') ?? String(inp.checked)) : null, inside: !!r && !!dlg && r.top >= dlg.top && r.bottom <= dlg.bottom, headings: hs, switches: document.querySelectorAll('.security [data-testid="auto-unlock-pin"]').length }`)
      const s = await shot(sp, `security-lock-switch-${theme}-1366`)
      log(`Security › Lock (${theme}): one "PIN keypad" switch, ON by default, inside the dialog`, info.found && info.switches === 1 && info.checked === 'true' && info.inside && info.headings.includes('PIN keypad'), { ...info, shot: s })
      if (theme === 'mirage') {
        await evalIn(sp, `const e = ${sw}; (e.matches('input,button,[role=switch]') ? e : e.querySelector('input,button,[role=switch]')).click(); return 1`)
        await wait(800)
        const off = await evalIn(sp, `return (await window.api.security.get()).autoUnlockPin`)
        const sOff = await shot(sp, `security-lock-switch-off-${theme}-1366`)
        await evalIn(sp, `const e = ${sw}; (e.matches('input,button,[role=switch]') ? e : e.querySelector('input,button,[role=switch]')).click(); return 1`)
        await wait(800)
        const on = await evalIn(sp, `return (await window.api.security.get()).autoUnlockPin`)
        log('Security › Lock: clicking the switch saves OFF, clicking again saves ON', off === false && on === true, { off, on, shot: sOff })
        // FIX-UX-login-keypad-auto-unlock-setting-review: both immediate settings are shared Switches, explained by the shared Tooltip (no title=).
        const rows = await evalIn(sp, `return [...document.querySelectorAll('.security [role=switch]')].map((b) => ({ id: b.dataset.testid, cls: b.className, title: b.closest('[title]')?.getAttribute('title') ?? null }))`)
        log('Security › Lock: "Lock when minimized" and "PIN keypad" rows are both role=switch in the same style, no title=', rows.length === 2 && rows[0].id === 'lock-on-minimize' && rows[1].id === 'auto-unlock-pin' && rows.every((r) => r.cls.startsWith('ui-switch') && r.title === null) && !(await evalIn(sp, `return !!document.querySelector('.security input[type=checkbox]')`)), rows)
        const mn = `document.querySelector('[data-testid="lock-on-minimize"]')`
        await evalIn(sp, `${mn}.click(); return 1`)
        await wait(800)
        const m1 = await evalIn(sp, `return (await window.api.security.get()).lockOnMinimize`)
        await evalIn(sp, `${mn}.click(); return 1`)
        await wait(800)
        const m2 = await evalIn(sp, `return (await window.api.security.get()).lockOnMinimize`)
        log('Security › Lock: clicking the minimize switch saves lockOnMinimize true, then false', m1 === true && m2 === false, { m1, m2 })
        // Real keyboard: focus the minimize switch, Tab over the inactivity select to the PIN-keypad switch.
        await evalIn(sp, `${mn}.focus(); document.activeElement?.blur(); ${mn}.focus(); return 1`)
        for (let n = 0; n < 2; n++) { await key(sp, 'keyDown', 'Tab', 'Tab', 9); await key(sp, 'keyUp', 'Tab', 'Tab', 9); await wait(200) }
        await wait(400)
        const tip = await evalIn(sp, `const t = document.querySelector('[role=tooltip]'); const r = t?.getBoundingClientRect(); return { focus: document.activeElement?.dataset.testid ?? null, text: t?.textContent ?? null, inside: !!r && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight }`)
        log('Security › Lock: keyboard focus on the PIN-keypad switch shows the tooltip with the new wording', tip.focus === 'auto-unlock-pin' && /A PIN set by an older version needs ✓ once; after that it unlocks automatically\./.test(tip.text ?? '') && tip.inside, { ...tip, shot: await shot(sp, `security-lock-tooltip-focus-${theme}-1366`) })
      }
      await evalIn(sp, `const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Done'); b?.click(); return !!b`)
      await wait(800)
    }
  }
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

  // 3) the screen after a profile click (first unlock): mirage + light at two sizes (the other themes are shot in step 1).
  //    Wrong PIN: the message sits between the dots and the keypad. Two wrong tries in total, below any delay.
  const runs = [['1366x768', 'mirage'], ['1366x768', 'light'], ['1920x1080', 'mirage'], ['1920x1080', 'light']]
  for (const [size, theme] of runs) {
    fs.rmSync(portFile(meLoc), { force: true })
    const prof = startProfile(me.id, size)
    const cp = await portOf(meLoc)
    await appUp(cp)
    await wait(2500)
    if (THEME_SET[theme]) { await evalIn(cp, `${THEME_SET[theme]} return 1`); await wait(400) }
    const label = `${theme}-${size.split('x')[0]}`
    // Real mouse presses on two keys: the dots must show no focus ring afterwards.
    await clickSel(cp, '.keypad button[data-key="7"]')
    await clickSel(cp, '.keypad button[data-key="3"]')
    await wait(300)
    const info = await padInfo(cp)
    const mouseRing = await ringOf(cp)
    const s = await shot(cp, `pad-${label}`)
    log(`after pick (${label}): round keys, no card behind, avatar, dots, pill <button>s, all inside the window`, info.stage === 'pad' && info.keys === 12 && info.round && /rgba\(0, 0, 0, 0\)|transparent/.test(info.cardBg ?? '') && info.avatar && info.dots >= 4 && info.actions.length >= 2 && info.actions.every((a) => a.startsWith('BUTTON:')) && info.bottom <= info.h, { ...info, shot: s })
    log(`pad (${label}): no focus ring around the dots after mouse use`, !mouseRing.ring, mouseRing)
    if (size === '1366x768') {
      // A wrong four-digit PIN (one counted attempt in this throw-away profile).
      await evalIn(cp, `const k = (d) => document.querySelector('.keypad button[data-key="' + d + '"]').click(); k('1'); k('1'); return 1`)
      await wait(100)
      await evalIn(cp, `document.querySelector('.keypad button[data-key="enter"]').click(); return 1`).catch(() => 0)
      await wait(120)
      const wrong = await wrongInfo(cp)
      const sw = await shot(cp, `wrong-${label}`)
      log(`wrong PIN (${label}): dots shake and the message shows between the dots and the keypad`, wrong.shake && /Wrong PIN/.test(wrong.msg) && wrong.between, { ...wrong, shot: sw })
      if (theme === 'mirage') {
        // Keyboard: Tab leaves the PIN field for the keypad, Shift+Tab returns to it: now the ring shows.
        await key(cp, 'keyDown', 'Tab', 'Tab', 9); await key(cp, 'keyUp', 'Tab', 'Tab', 9)
        await key(cp, 'keyDown', 'Tab', 'Tab', 9, 8); await key(cp, 'keyUp', 'Tab', 'Tab', 9, 8)
        await wait(300)
        const kb = await ringOf(cp)
        log(`pad (${label}): keyboard focus on the PIN field shows the ring`, kb.ring && kb.focus === 'PIN', { ...kb, shot: await shot(cp, `pad-keyboard-focus-${label}`) })
      }
    }
    killTree(prof.pid); killOrphans(); await wait(2500)
  }
} catch (e) { log('harness error', false, String(e?.stack ?? e)) }
killOrphans()
const failed = out.filter((o) => !o.pass).length
console.log(failed ? `RESULT: ${failed} FAILED of ${out.length}` : `RESULT: all ${out.length} passed`)
process.exit(failed ? 1 : 0)
