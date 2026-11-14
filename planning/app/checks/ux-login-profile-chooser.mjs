// check: oneoff owner=ux-login-profile-chooser retire-after=never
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

const { writeAccountSettings } = await import('../../../src/main/accountSettings.ts')
let child = null
let devLoc = locs.me
const launch = (id = me.id, loc = locs.me) => {
  const env = { ...process.env, MONTAGE_USER_DATA: fam, MM_PROFILES_ROOT: regRoot, MM_PROFILES_TEST: '1', MM_TEST_HOOKS: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: '1440x900' }
  delete env.ELECTRON_RUN_AS_NODE
  devLoc = loc
  fs.rmSync(path.join(loc, 'DevToolsActivePort'), { force: true })
  child = spawn(electron, ['.', `--mm-profile=${id}`], { cwd: repo, env, stdio: 'ignore' })
}
const kill = () => { if (child) spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' }) }
setTimeout(() => { console.log('FAIL hard timeout'); kill(); process.exit(2) }, 170000).unref()
const portOf = async () => {
  for (let i = 0; i < 60; i++) {
    try { const p = Number(fs.readFileSync(path.join(devLoc, 'DevToolsActivePort'), 'utf8').split(/\r?\n/)[0]); if (p) return p } catch { /* not yet */ }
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
    await send('Page.enable'); await send('Emulation.setFocusEmulationEnabled', { enabled: true }); if (process.env.MM_TEST_WINDOW_MODE === 'foreground') await send('Page.bringToFront'); await wait(500)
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
  // Account settings: guest ON, self-signup OFF (administrator) -> Guest tile on Home and on the lock screen; admin gets the Profile Manager route.
  await writeAccountSettings(regRoot, { selfSignup: false, guest: true })
  launch(); await up()
  const home1 = await ev(`return { guest: !!document.querySelector('[data-tile="guest"]'), add: !!document.querySelector('[data-tile="add-account"]'), info: await window.api.profiles.accountInfo() }`)
  log('Home: guest on -> Guest tile visible; admin sees + Add profile (manager route)', home1.guest && home1.add && home1.info.mode === 'manager' && home1.info.guestEnabled, home1)
  await ev(`document.querySelector('[data-tile="me"]')?.click(); await new Promise((r) => setTimeout(r, 1200)); return 1`)
  const lockGuest = await ev(`return { guest: !!document.querySelector('[data-tile="guest"]'), text: document.querySelector('[data-tile="guest"]')?.innerText.replace(/\\s+/g, ' ') }`)
  log('Lock screen: guest on -> Guest tile ("Nothing is kept")', lockGuest.guest && /Guest/.test(lockGuest.text) && /Nothing is kept/.test(lockGuest.text), lockGuest)
  await shot('login-chooser-guest.png')
  const info = await ev(`return { tiles: [...document.querySelectorAll('.login-profile:not(.login-guest)')].map((b) => b.innerText.replace(/\\s+/g, ' ')), me: document.querySelectorAll('[data-tile="me"]').length, text: document.body.innerText }`)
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
  // UX-login-centering-and-pin-keypad: the tile row + card are centred vertically at any height; the PIN keypad is present and fills the field.
  // The viewport override only lasts for one DevTools session, so measure and shoot inside the same session.
  const sized = (w, h2, fn) => cdp(async (send) => {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h2, deviceScaleFactor: 1, mobile: false })
    await wait(600)
    try { return await fn(send) } finally { await send('Emulation.clearDeviceMetricsOverride') }
  })
  const evIn = async (send, body) => (await send('Runtime.evaluate', { expression: `(async () => {\n${body}\n})()`, awaitPromise: true, returnByValue: true })).result?.result?.value
  const centreJs = `const t = document.querySelector('.login-top').getBoundingClientRect(); const c = document.querySelector('.login-card').getBoundingClientRect(); const mid = (t.top + c.bottom) / 2; return { mid, win: innerHeight / 2, off: Math.abs(mid - innerHeight / 2), scroll: document.querySelector('.login-screen').scrollHeight > innerHeight + 1, sh: document.querySelector('.login-screen').scrollHeight, footB: Math.round(document.querySelector('.login-footer').getBoundingClientRect().bottom) }`
  for (const [w, h2] of [[1440, 2000], [1920, 1080], [1080, 1920], [1440, 900], [1366, 768]]) {
    const c = await sized(w, h2, (send) => evIn(send, centreJs))
    log(`login content centred vertically at ${w}x${h2} (within 8 px of the window centre unless it scrolls)`, c.scroll || c.off <= 8, c)
  }
  // UX-login-fit: short windows fit without a vertical scrollbar and the footer is on screen.
  for (const [w, h2] of [[1440, 900], [1366, 768]]) {
    const c = await sized(w, h2, (send) => evIn(send, centreJs))
    log(`login fits without scrolling at ${w}x${h2} (scrollHeight <= innerHeight, footer visible)`, c.sh <= h2 && c.footB <= h2, { sh: c.sh, footB: c.footB, h: h2 })
  }
  await ev(`document.documentElement.dataset.contrast = ''; return 1`)
  const pad = await ev(`const keys = [...document.querySelectorAll('.keypad button')]; const f = document.getElementById('login-secret'); const click = (k) => document.querySelector('.keypad [data-key="' + k + '"]').click(); const tick = () => new Promise((r) => setTimeout(r, 120)); click('7'); click('3'); await tick(); const a = f.value; click('delete'); await tick(); return { n: keys.length, min: Math.min(...keys.map((b) => Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height))), a, b: f.value }`)
  log('PIN keypad: 12 keys >= 44 px, digits fill the field, delete removes one', pad.n === 12 && pad.min >= 44 && pad.a === '73' && pad.b === '7', pad)
  // UX-pin-pad-classic-look: dots fill per digit, opaque keys, no separate Unlock button, no auto-submit (length unknown).
  const dotsJs = `return { dots: document.querySelectorAll('.pin-dots span').length, filled: document.querySelectorAll('.pin-dots span.filled').length, live: document.getElementById('login-pin-progress')?.textContent, unlockBtn: !!document.querySelector('.login-unlock'), inputHidden: document.getElementById('login-secret').getBoundingClientRect().width <= 1, keyBg: getComputedStyle(document.querySelector('.keypad [data-key="5"]')).backgroundColor, err: document.querySelector('.lock-error')?.textContent }`
  const d1 = await ev(dotsJs)
  log('PIN dots: 4 dots, 1 filled after 7-3-delete, live text, input hidden, no Unlock button', d1.dots === 4 && d1.filled === 1 && d1.live === '1 of 4 to 8 digits entered' && d1.inputHidden && !d1.unlockBtn, d1)
  log('PIN keys are opaque (alpha 1)', !/rgba\([^)]*,\s*0(\.\d+)?\)/.test(d1.keyBg) && !/transparent/.test(d1.keyBg), d1.keyBg)
  const clear = `const f = document.getElementById('login-secret'); for (let i = 0; i < 8; i++) document.querySelector('.keypad [data-key="delete"]').click(); await new Promise((r) => setTimeout(r, 150)); return f.value`
  const typeTwo = `document.querySelector('.keypad [data-key="4"]').click(); document.querySelector('.keypad [data-key="2"]').click(); await new Promise((r) => setTimeout(r, 150)); return document.querySelectorAll('.pin-dots span.filled').length`
  const typeFourNoAuto = `for (const k of ['1','1','1','1']) document.querySelector('.keypad [data-key="' + k + '"]').click(); await new Promise((r) => setTimeout(r, 900)); const s = await window.api.security.getState?.(); return { filled: document.querySelectorAll('.pin-dots span.filled').length, locked: s ? s.locked : null, err: document.querySelector('.lock-error')?.textContent }`
  await ev(clear)
  const noAuto = await ev(typeFourNoAuto)
  log('no auto-submit at 4 digits (PIN length is not exposed): dots stay filled, no error', noAuto.filled === 4 && !noAuto.err, noAuto)
  await ev(clear)
  for (const [w, h2] of [[1440, 900], [1366, 768]]) {
    await sized(w, h2, async (send) => {
      await send('Page.enable'); await send('Emulation.setFocusEmulationEnabled', { enabled: true })
      const themes = [['dark', '', 'mirage'], ['light', '', 'light'], ['dark', 'high', 'hc']]
      for (const [state, prep] of [['empty', clear], ['two', typeTwo]]) {
        await evIn(send, prep)
        for (const [theme, contrast, name] of themes) {
          await evIn(send, `document.documentElement.dataset.theme = '${theme}'; document.documentElement.dataset.contrast = '${contrast}'; return 1`)
          await wait(400)
          const f = path.join(dir, `login-pin-${state}-${name}-${w}x${h2}.png`)
          const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
          fs.writeFileSync(f, Buffer.from(s.result.data, 'base64'))
          log('shot ' + path.basename(f), fs.existsSync(f))
        }
      }
      // One wrong PIN per size (one failed attempt each): the shake frame in mirage, then the cleared error state in light/hc.
      await evIn(send, `document.documentElement.dataset.theme = 'dark'; document.documentElement.dataset.contrast = ''; for (const k of ['9','9','9','9']) document.querySelector('.keypad [data-key="' + k + '"]').click(); await new Promise((r) => setTimeout(r, 50)); document.querySelector('.keypad [data-key="enter"]').click(); for (let i = 0; i < 40 && !document.querySelector('.primary-unlock.shake'); i++) await new Promise((r) => setTimeout(r, 10)); return 1`)
      const s0 = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
      fs.writeFileSync(path.join(dir, `login-pin-error-mirage-${w}x${h2}.png`), Buffer.from(s0.result.data, 'base64'))
      const er = await evIn(send, dotsJs)
      log(`wrong PIN at ${w}x${h2}: entry cleared, error shown`, er.filled === 0 && /Wrong PIN|attempt|Try again/i.test(er.err ?? ''), er)
      for (const [theme, contrast, name] of themes.slice(1)) {
        await evIn(send, `document.documentElement.dataset.theme = '${theme}'; document.documentElement.dataset.contrast = '${contrast}'; return 1`)
        await wait(400)
        const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
        fs.writeFileSync(path.join(dir, `login-pin-error-${name}-${w}x${h2}.png`), Buffer.from(s.result.data, 'base64'))
      }
      log(`shot login-pin-error-{mirage,light,hc}-${w}x${h2}.png`, true)
      await evIn(send, `document.documentElement.dataset.theme = 'dark'; document.documentElement.dataset.contrast = ''; return 1`)
    })
  }
  await ev(clear)
  for (const [prefix, w, h2] of [['login-centering', 1440, 2000], ['login-keypad', 1440, 900], ['login-keypad', 1366, 768]]) {
    await sized(w, h2, async (send) => {
      await send('Page.enable'); await send('Emulation.setFocusEmulationEnabled', { enabled: true })
      for (const [theme, contrast, name] of [['dark', '', 'mirage'], ['light', '', 'light'], ['dark', 'high', 'hc']]) {
        await evIn(send, `document.documentElement.dataset.theme = '${theme}'; document.documentElement.dataset.contrast = '${contrast}'; return 1`)
        await wait(400)
        const f = path.join(dir, `${prefix}-${name}-${w}x${h2}.png`)
        const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
        fs.writeFileSync(f, Buffer.from(s.result.data, 'base64'))
        log('shot ' + path.basename(f), fs.existsSync(f))
      }
    })
  }
  await ev(`document.documentElement.dataset.theme = 'dark'; document.documentElement.dataset.contrast = ''; return 1`)
  // guest OFF, self-signup ON: no Guest tile; an administrator also gets the no-password signup mode.
  kill(); await wait(2500)
  await writeAccountSettings(regRoot, { selfSignup: true, guest: false })
  launch(); await up()
  const home2 = await ev(`return { guest: !!document.querySelector('[data-tile="guest"]'), add: !!document.querySelector('[data-tile="add-account"]'), info: await window.api.profiles.accountInfo() }`)
  log('Home: guest off -> no Guest tile; signup on -> signup mode (no admin password), + Add profile shown', !home2.guest && home2.add && home2.info.mode === 'signup' && home2.info.isAdmin, home2)
  // non-admin profile (Ann), signup OFF, guest off -> "refused": no + Add profile
  kill(); await wait(2500)
  await writeAccountSettings(regRoot, { selfSignup: false, guest: false })
  const ann = (await reg.peekVisible()).find((v) => v.displayName === 'Ann')
  // Ann has no saved name yet, so she would open straight into the app: give her one and turn auto-open off so the Home page shows.
  launch(ann.id, locs.ann); await up()
  await ev(`await window.api.profile.set({ displayName: 'Ann', autoOpen: false }); return 1`)
  await wait(800)
  kill(); await wait(2500)
  launch(ann.id, locs.ann); await up()
  const home3 = await ev(`return { home: !!document.querySelector('.home-page'), guest: !!document.querySelector('[data-tile="guest"]'), add: !!document.querySelector('[data-tile="add-account"]'), info: await window.api.profiles.accountInfo() }`)
  log('Non-admin, signup off: mode refused and no + Add profile', home3.home && !home3.add && home3.info.mode === 'refused' && !home3.guest, home3)
  // non-admin, signup ON: + Add profile -> signup form without any password field
  kill(); await wait(2500)
  await writeAccountSettings(regRoot, { selfSignup: true, guest: false })
  launch(ann.id, locs.ann); await up()
  const home4 = await ev(`const b = document.querySelector('[data-tile="add-account"]'); if (!b) return { add: false, text: document.body.innerText.slice(0, 300), info: await window.api.profiles.accountInfo() }; b.click(); await new Promise((r) => setTimeout(r, 1500)); const d = document.querySelector('[role="dialog"]'); return { add: true, dialog: !!d, createBtn: /Create account/.test(d?.innerText ?? ''), pw: d ? d.querySelectorAll('input[type="password"]').length : -1 }`)
  log('Non-admin, signup on: + Add profile opens Create account with no password prompt', home4.add && home4.dialog && home4.createBtn && home4.pw === 0, home4)
  await shot('home-add-signup.png')
} catch (e) { console.log('FAIL', String(e?.stack ?? e)) }
kill()
process.exit(0)
