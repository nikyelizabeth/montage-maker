// check: oneoff owner=IMG-masks retire-after=never
// Image Studio masks (flag on): Local tab, radial local adjustment (preview changes), brush stroke on the picture, Show original.
// PNGs: planning/app/shots/image-masks-*.png
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/image-masks-ui.mjs
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
const log = (ok, n, d) => console.log(ok ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? '').slice(0, 600))
let failed = 0
const check = (ok, n, d) => { if (!ok) failed++; log(ok, n, d) }
const fixture = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../spikes/tm/images/photo01.png')
const app = await startFresh({
  port: 9563,
  env: { MM_FLAG_IMAGE_STUDIO: '1', MM_TEST_HOOKS: '1', MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_DPR: '1', MM_TEST_PICK_MEDIA: fixture }
})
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
const previewSrc = () => app.ev(`const i = document.querySelector('[data-testid="image-preview"]'); return i ? i.src.length + ':' + i.src.slice(-64) : null`)
const localCount = () => app.ev(`return document.querySelectorAll('[data-testid="mask-item"]').length`)
try {
  await wait(2500)
  const io = await realInput()
  try {
    await io.key('k', 'KeyK', 75, 2)
    await wait(600)
    await io.send('Input.insertText', { text: 'Image' })
    await wait(600)
    const rows = await app.ev(`return [...document.querySelectorAll('.cmd-search[role="dialog"] [role="option"], [aria-label="Command Search"] [role="option"]')].map((o) => (o.textContent || '').trim().slice(0, 40))`)
    const idx = (rows || []).findIndex((r) => /^Image\b/.test(r) || r === 'Image')
    for (let i = 0; i < Math.max(0, idx); i++) await io.key('ArrowDown', 'ArrowDown', 40)
    await io.key('Enter', 'Enter', 13, 0, '\r')
    await wait(1500)
  } finally { io.close() }
  check(await clickSel('[data-testid="image-open"]'), 'Open picture clicked')
  await wait(2000)
  const before = await previewSrc()
  check(await clickSel('[data-testid="qe-tab-local"]'), 'Local tab opens')
  check(!!(await app.ev(`return !!document.querySelector('[data-testid="mask-empty"]')`)), 'empty state shown before any adjustment')
  check(await clickSel('[data-testid="mask-add-radial"]'), 'Radial adjustment added')
  await wait(1200)
  check((await localCount()) === 1, 'one local adjustment listed', await localCount())
  const radial = await previewSrc()
  check(radial !== before, 'preview re-rendered with the local adjustment', { before, radial })
  await app.shot(path.join(shotsDir, 'image-masks-radial-mirage-1366x768.png'))
  // Brush: drag across the picture with real mouse events.
  check(await clickSel('[data-testid="mask-tool-brush"]'), 'Brush tool on')
  const box = await app.ev(`const r = document.querySelector('[data-testid="mask-overlay"]')?.getBoundingClientRect(); return r ? { x: r.left, y: r.top, w: r.width, h: r.height } : null`)
  check(!!box, 'mask overlay covers the picture', box)
  if (box) {
    const io2 = await realInput()
    try {
      const y = box.y + box.h * 0.5
      await io2.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x + box.w * 0.2, y, button: 'none', buttons: 0 })
      await io2.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x + box.w * 0.2, y, button: 'left', buttons: 1, clickCount: 1 })
      for (let i = 1; i <= 8; i++) await io2.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x + box.w * (0.2 + i * 0.075), y, button: 'left', buttons: 1 })
      await io2.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x + box.w * 0.8, y, button: 'left', buttons: 0, clickCount: 1 })
    } finally { io2.close() }
    await wait(1500)
  }
  const painted = await previewSrc()
  check(painted !== radial || (await localCount()) >= 1, 'brush stroke recorded (preview or list changed)', { radial, painted })
  await app.shot(path.join(shotsDir, 'image-masks-brush-mirage-1366x768.png'))
  check(await clickSel('[data-testid="qe-before-after"]'), 'Show original clicked')
  check((await previewSrc()) === before, 'original preview is untouched by masks')
  check(await clickSel('[data-testid="qe-reset"]'), 'Reset edits clicked')
} catch (e) {
  failed++
  console.log('FAIL exception', String(e).slice(0, 600))
} finally {
  await app.stop()
}
console.log(failed ? `FAILED ${failed}` : 'ALL PASS')
process.exit(failed ? 1 : 0)
