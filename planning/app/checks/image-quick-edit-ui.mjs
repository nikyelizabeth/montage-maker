// check: oneoff owner=IMG-quick-edit retire-after=never
// Image Studio quick-edit (flag on): open a picture from the Library, turn it with a REAL click, toggle original/edited. Shots 1366x768.
// The native save dialog cannot be driven here. PNGs: planning/app/shots/image-quick-edit-*.png
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/image-quick-edit-ui.mjs
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
const log = (ok, n, d) => console.log(ok ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? '').slice(0, 600))
let failed = 0
const check = (ok, n, d) => { if (!ok) failed++; log(ok, n, d) }
const app = await startFresh({ port: 9561, env: { MM_FLAG_IMAGE_STUDIO: '1', MM_TEST_HOOKS: '1', MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_DPR: '1' } })
const setTheme = (light) =>
  app.ev(`const r = document.documentElement; r.dataset.skin = '${light ? 'light' : 'mirage'}'; r.dataset.theme = '${light ? 'light' : 'dark'}'; delete r.dataset.contrast; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 400)); return true`)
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
  return { send, close: () => ws.close() }
}
// Real mouse click on the centre of the first element matching `sel` whose text matches `re` (or any).
const clickSel = async (sel, re) => {
  const io = await realInput()
  try {
    const pt = await app.ev(`const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => ${re ? `/${re}/i.test(x.textContent || '')` : 'true'}); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }`)
    if (!pt) return false
    await io.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pt.x, y: pt.y, button: 'none', buttons: 0 })
    await io.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', buttons: 1, clickCount: 1 })
    await io.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', buttons: 0, clickCount: 1 })
    await wait(900)
    return true
  } finally { io.close() }
}
const size = () => app.ev(`const i = document.querySelector('[data-testid="image-preview"]'); return i ? { w: i.naturalWidth, h: i.naturalHeight, src: i.src.length } : null`)
try {
  await app.makeLibrary(['images/photo01.png', 'images/photo02.png'])
  await app.restart({ graceful: true })
  await wait(2500)
  check(await clickSel('nav.home-tabs button', '^\\s*Library'), 'Library page opens')
  await wait(1500)
  check(await clickSel('.card'), 'a picture is selected')
  check(await clickSel('button', '^More'), 'More menu opens')
  check(await clickSel('[role="menuitem"]', 'Edit in Image Studio'), 'Edit in Image Studio clicked')
  await wait(2500)
  const before = await size()
  check(!!(await app.ev(`return !!document.querySelector('[data-testid="image-quick-edit"]')`)), 'quick-edit panel shows with a picture open')
  check(await clickSel('[data-testid="qe-tab-crop"]'), 'Crop tab opens')
  check(await clickSel('[data-testid="qe-turn-right"]'), 'Turn right clicked')
  await wait(900)
  const after = await size()
  check(!!before && !!after && before.w === after.h && before.h === after.w, 'preview is turned (width and height swapped)', { before, after })
  await app.shot(path.join(shotsDir, 'image-quick-edit-crop-mirage-1366x768.png'))
  check(await clickSel('[data-testid="qe-tab-adjust"]'), 'Adjust tab opens')
  await app.shot(path.join(shotsDir, 'image-quick-edit-adjust-mirage-1366x768.png'))
  check(await clickSel('[data-testid="qe-before-after"]'), 'Show original clicked')
  const orig = await size()
  check(!!orig && !!before && orig.w === before.w && orig.h === before.h, 'show original gives the unedited preview', { orig, before })
  await setTheme(true)
  await app.shot(path.join(shotsDir, 'image-quick-edit-original-light-1366x768.png'))
  check(await clickSel('[data-testid="qe-reset"]'), 'Reset edits clicked')
} catch (e) {
  failed++
  console.log('FAIL exception', String(e).slice(0, 600))
} finally {
  await app.stop()
}
console.log(failed ? `FAILED ${failed}` : 'ALL PASS')
process.exit(failed ? 1 : 0)
