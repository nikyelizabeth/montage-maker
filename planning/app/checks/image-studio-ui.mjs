// check: oneoff owner=IMG-core-c retire-after=never
// Image Studio (flag on): Library right-click > Edit in Image Studio opens the picture on the Image page. Shots in 2 themes.
// The native save dialog cannot be driven here, so the saved notice is not checked.
// PNGs: planning/app/shots/image-studio-*.png
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/image-studio-ui.mjs
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
const log = (ok, n, d) => console.log(ok ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? '').slice(0, 600))
let failed = 0
const check = (ok, n, d) => { if (!ok) failed++; log(ok, n, d) }
const app = await startFresh({ port: 9552, env: { MM_FLAG_IMAGE_STUDIO: '1', MM_TEST_HOOKS: '1',MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_DPR: '1' } })
const setTheme = (light) =>
  app.ev(`const r = document.documentElement; r.dataset.skin = '${light ? 'light' : 'mirage'}'; r.dataset.theme = '${light ? 'light' : 'dark'}'; delete r.dataset.contrast; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 400)); return true`)
// Pages are opened through Command Search (Ctrl K) with REAL input (CDP key events): synthetic DOM events do not run the command.
const realInput = async () => {
  const all = await app.targets()
  const t = all.find((x) => !/picker|#view|#popout|[?&]view=/i.test(x.url)) ?? all[0]
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('DevTools connection failed')) })
  const send = (method, params = {}) => Promise.race([
    new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) }),
    new Promise((resolve) => setTimeout(() => resolve({ timeout: method }), 10000))
  ])
  await send('Page.enable')
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })
  const key = async (k, code, vk, modifiers = 0, text) => {
    await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key: k, code, windowsVirtualKeyCode: vk, modifiers, ...(text ? { text } : {}) })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk, modifiers })
  }
  return { send, key, close: () => ws.close() }
}
const DLG = '.cmd-search[role="dialog"], [aria-label="Command Search"]'
// Real mouse click on the Home tab row button with this label.
const tab = async (name) => {
  const io = await realInput()
  try {
    const click = async (pt) => {
      await io.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pt.x, y: pt.y, button: 'none', buttons: 0 })
      await io.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', buttons: 1, clickCount: 1 })
      await io.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', buttons: 0, clickCount: 1 })
      await wait(900)
    }
    const centre = (sel, label) => app.ev(`const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => ${label ? `x.textContent.replace('●', '').replace('▾', '').trim() === ${JSON.stringify(label)}` : 'true'}); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }`)
    let pt = await centre('nav.home-tabs button', name)
    if (!pt) {
      // Another page: the page selector pill on the left of the studio bar lists every page.
      const pill = await centre('.studio-pill')
      if (!pill) return false
      await click(pill)
      pt = await centre('[role="menuitem"], [role="menuitemradio"], [role="option"]', name)
    }
    if (pt) {
      await click(pt)
      await wait(900)
      return true
    }
    await io.key('k', 'KeyK', 75, 2)
    await wait(600)
    if (!(await app.ev(`return !!document.querySelector('${DLG}')`))) return false
    await io.send('Input.insertText', { text: name })
    await wait(600)
    const rows = await app.ev(`return [...document.querySelectorAll('${DLG} [role="option"]')].map((o) => (o.textContent || '').trim().slice(0, 40))`)
    const idx = rows.findIndex((r) => r.startsWith(name))
    if (idx < 0) { console.log('rows', JSON.stringify(rows)); return false }
    for (let i = 0; i < idx; i++) await io.key('ArrowDown', 'ArrowDown', 40)
    await wait(200)
    await io.key('Enter', 'Enter', 13, 0, '\r')
    await wait(1500)
    return true
  } finally { io.close() }
}
try {
  await app.makeLibrary(['images/photo01.png', 'images/photo02.png'])
  await app.restart({ graceful: true })
  await wait(2500)
  check(await tab('Image'), 'Image page is in the page list with the flag on')
  await wait(2000)
  const empty = await app.ev(`return { empty: !!document.querySelector('[data-testid="image-empty"]'), ws: !!document.querySelector('[data-testid="image-workspace"]'), text: document.body.innerText.slice(0, 300) }`)
  check(empty.empty, 'Image page empty state shows', empty)
  await app.shot(path.join(shotsDir, 'image-studio-empty-mirage-1366x768.png'))
  await setTheme(true)
  await app.shot(path.join(shotsDir, 'image-studio-empty-light-1366x768.png'))
  await setTheme(false)

  check(await tab('Library'), 'Library page opens')
  await wait(1500)
  const io = await realInput()
  let menu
  try {
    const rect = (sel, re) => app.ev(`const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => ${re ? `/${re}/i.test(x.textContent || '')` : 'true'}); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + Math.min(40, r.width / 2), y: r.top + Math.min(40, r.height / 2) }`)
    const press = async (pt, button) => {
      await io.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pt.x, y: pt.y, button: 'none', buttons: 0 })
      await io.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button, buttons: button === 'right' ? 2 : 1, clickCount: 1 })
      await io.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button, buttons: 0, clickCount: 1 })
      await wait(700)
    }
    const card = await rect('.card')
    if (!card) menu = { ok: false, why: 'no card' }
    else {
      await press(card, 'left')
      // The entry lives in the selection bar's "More" menu (the right-click menu has the player/project actions only).
      const more = await rect('button', '^More')
      if (more) await press(more, 'left')
      const item = await rect('[role="menuitem"]', 'Edit in Image Studio')
      if (!item) await app.shot(path.join(shotsDir, 'image-studio-debug.png'))
      if (!item) menu = { ok: false, why: 'no menu item', items: await app.ev(`return [...document.querySelectorAll('[role="menuitem"]')].map((e) => e.textContent.trim()).slice(0, 14)`) }
      else {
        await press(item, 'left')
        await wait(2500)
        menu = { ok: true, preview: await app.ev(`return !!document.querySelector('[data-testid="image-preview"]')`) }
      }
    }
  } finally { io.close() }
  check(menu.ok && menu.preview, 'Library select a picture > More > Edit in Image Studio opens it', menu)
  await app.shot(path.join(shotsDir, 'image-studio-opened-mirage-1366x768.png'))
  await setTheme(true)
  await app.shot(path.join(shotsDir, 'image-studio-opened-light-1366x768.png'))
} catch (e) {
  failed++
  console.log('FAIL exception', String(e).slice(0, 600))
} finally {
  await app.stop()
}
console.log(failed ? `FAILED ${failed}` : 'ALL PASS')
process.exit(failed ? 1 : 0)
