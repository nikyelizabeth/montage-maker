// check: oneoff owner=ux-onboarding-steps-shot retire-after=never
// UX-onboarding-6-steps-b CP1: walks the 6 onboarding steps, one shot each; on Look picks Light then High contrast and checks the saved appearance.
// Run after `npm run build`: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-onboarding-steps-shot.mjs
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

// Without MM_SHOT_SIZE the check first re-runs itself at 2560x1440 and 3440x1440 (shots in planning/app/shots/onboarding-<size>/).
// MM_SHOT_SCALE=1.5 (CP2 of UX-onboarding-6-steps-c): one run at 1366x768 with the window zoomed to 150% (shots in onboarding-1366x768-150/).
const scale = Number(process.env.MM_SHOT_SCALE ?? 1)
if (scale !== 1 && !process.env.MM_SHOT_SIZE) process.env.MM_SHOT_SIZE = '1366x768'
if (!process.env.MM_SHOT_SIZE) {
  for (const size of ['2560x1440', '3440x1440']) {
    console.log('--- size', size)
    const r = spawnSync(process.execPath, [process.argv[1]], { env: { ...process.env, MM_SHOT_SIZE: size }, stdio: 'inherit' })
    console.log('size', size, 'exit', r.status)
  }
}
const repo = process.cwd()
const dir = process.env.MM_SHOT_SIZE ? path.join(repo, 'planning', 'app', 'shots', 'onboarding-' + process.env.MM_SHOT_SIZE + (scale !== 1 ? '-' + Math.round(scale * 100) : '')) : path.join(repo, 'planning', 'app', 'shots')
mkdirSync(dir, { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (name, pass, detail) => console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
const data = path.join(tmpdir(), 'mm-h1', `onb-${Date.now()}`)
mkdirSync(data, { recursive: true })
const port = 9396
const env = { ...process.env, MONTAGE_USER_DATA: data, MM_TEST_HOOKS: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: process.env.MM_SHOT_SIZE ?? '1366x768' }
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
    await send('Page.enable'); await send('Emulation.setFocusEmulationEnabled', { enabled: true }); if (process.env.MM_TEST_WINDOW_MODE === 'foreground') await send('Page.bringToFront'); await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 }); await send('Runtime.evaluate', { expression: 'document.activeElement && document.activeElement.blur && document.activeElement.blur()' }); await wait(500)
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
  if (scale !== 1) {
    await ev(`window.api.setZoom(${scale}); await new Promise((r) => setTimeout(r, 800)); return 1`)
    const w = await ev('return window.innerWidth')
    log('window zoomed (CSS viewport shrinks by the scale)', w < 1366 / scale + 40 && w > 1366 / scale - 40, { innerWidth: w, scale })
  }
  const labels =await ev(`return [...document.querySelectorAll('.onb-dots li')].map((l) => l.textContent.trim())`)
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
      await shot(`onboarding-step${i + 1}-${slug}.png`) // default Mirage theme, used for the side-by-side
      await ev(`document.querySelector('[data-theme-preview="light"]')?.click(); await new Promise((r) => setTimeout(r, 800)); return 1`)
      const s1 = await ev(`return (await window.api.getSettings()).ui?.appearance ?? null`)
      log('Light saved at once', s1?.theme === 'light', s1)
      await shot(`onboarding-step${i + 1}-${slug}-light.png`)
      await ev(`document.querySelector('[data-testid="setup-high-contrast"]')?.click(); await new Promise((r) => setTimeout(r, 800)); return 1`)
      const s2 = await ev(`return (await window.api.getSettings()).ui?.appearance ?? null`)
      log('High contrast saved at once', s2?.highContrast === true && s2?.theme === 'light', s2)
      await shot(`onboarding-step${i + 1}-${slug}-hc.png`)
    } else await shot(`onboarding-step${i + 1}-${slug}.png`)
    const fit = await ev(`const r = document.querySelector('.onb-actions, .onb-hero-actions')?.getBoundingClientRect(); const bs = [...document.querySelectorAll('.onb-actions button, .onb-hero-actions button')].map((b) => b.getBoundingClientRect()); const sb = document.querySelector('.setup-body'); return { sw: document.documentElement.scrollWidth, iw: window.innerWidth, ih: window.innerHeight, actionsBottom: r ? Math.round(r.bottom) : null, btnsInside: bs.length > 0 && bs.every((b) => b.top >= 0 && b.bottom <= window.innerHeight && b.right <= window.innerWidth), pageScrolls: document.documentElement.scrollHeight > window.innerHeight + 1, bodyScrolls: sb ? sb.scrollHeight > sb.clientHeight + 1 : null, wide: [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 1).slice(0, 4).map((e) => e.tagName + '.' + String(e.className).slice(0, 40) + ':' + Math.round(e.getBoundingClientRect().right)), box: ['.onb-screen', '.onb-card', '.setup-body'].map((q) => { const e = document.querySelector(q); return e ? q + ' h' + Math.round(e.getBoundingClientRect().height) + ' sh' + e.scrollHeight : q }) }`)
    const hidden = await ev(`return getComputedStyle(document.documentElement).overflowX === 'hidden'`)
    log(`step ${i + 1} no horizontal page scroll`, fit.sw <= fit.iw || hidden, { ...fit, hidden })
    log(`step ${i + 1} action row inside the viewport`, fit.btnsInside, fit)
    if (i < labels.length - 1) {
      const ok = await click('/^(Continue|Get started)$/')
      log(`Continue on step ${i + 1}`, ok)
    }
  }
  const btns = await ev(`return [...document.querySelectorAll('.onb-screen .onb-actions button')].map((b) => b.textContent.trim())`)
  log('last step has Back and Finish -> Hub', btns.includes('Back') && btns.some((t) => /^Finish/.test(t)), btns)
  // CP3: back to the Profile step, set a PIN through the existing Security dialog, finish, relaunch: the chooser lists the profile and it asks for the PIN.
  await click('/^Back$/'); await click('/^Back$/')
  log('back on Profile step', /profile/i.test(await active()), await active())
  await ev(`const b = [...document.querySelectorAll('.onb-screen button')].find((x) => /Protect with a PIN|Change the app lock/i.test(x.textContent)); b?.click(); await new Promise((r) => setTimeout(r, 1000)); return !!b`)
  const dlg = await ev(`return !!document.querySelector('.security-form')`)
  log('Security dialog opened from Profile step', dlg)
  await ev(`const seg = [...document.querySelectorAll('.segmented button')].find((x) => /^PIN$/i.test(x.textContent.trim())); seg?.click(); await new Promise((r) => setTimeout(r, 300)); return !!seg`)
  await ev(`const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
    for (const el of document.querySelectorAll('.security-form input[type=password]')) { set.call(el, '7391'); el.dispatchEvent(new Event('input', { bubbles: true })) }
    await new Promise((r) => setTimeout(r, 300))
    document.querySelector('.security-form button[type=submit]')?.click(); await new Promise((r) => setTimeout(r, 2500)); return 1`)
  const sec = await ev(`return (await window.api.security.get())?.mode ?? null`)
  log('PIN lock set via dialog', sec === 'pin', sec)
  await ev(`for (let i = 0; i < 4; i++) { const b = [...document.querySelectorAll('.dialog button, [role="dialog"] button')].find((x) => /^Done$/.test(x.textContent.trim())); if (!b) break; b.click(); await new Promise((r) => setTimeout(r, 500)) } return 1`)
  await click('/^Continue$/'); await click('/^Continue$/')
  await click('/^Finish/')
  await wait(2000)
  kill(); await wait(2500)
  child = spawn(path.join(repo, 'node_modules', 'electron', 'dist', 'electron.exe'), ['.', `--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1'], { cwd: repo, env, stdio: 'ignore' })
  for (let i = 0; i < 60; i++) { try { if ((await ev('return typeof window.api?.getSettings')) === 'function') break } catch { /* not up */ } await wait(1000) }
  await wait(1500)
  const chooser = await ev(`return { tile: !!document.querySelector('[data-tile]'), text: document.body.innerText.slice(0, 160) }`)
  log('chooser lists the profile', chooser.tile, chooser)
  await ev(`document.querySelector('[data-tile]')?.click(); await new Promise((r) => setTimeout(r, 1200)); return 1`)
  const lock = await ev(`return document.body.innerText.slice(0, 200)`)
  log('lock screen asks for the PIN', /unlock|pin/i.test(lock), lock)
} catch (e) { console.log('FAIL', String(e?.stack ?? e)) }
kill()
process.exit(0)
