// check: oneoff owner=IMG-retouch retire-after=never
// Image Studio retouch (flag on): Retouch tab > Dodge stroke dragged on the picture changes the preview, an entry is listed,
// Undo last stroke removes it, a Blur stroke is kept for the shot, reset clears.
// PNGs: planning/app/shots/image-retouch-*.png
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/image-retouch-ui.mjs
import path from 'node:path'
import os from 'node:os'
import { mkdtempSync } from 'node:fs'
import sharp from 'sharp'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
const log = (ok, n, d) => console.log(ok ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? '').slice(0, 600))
let failed = 0
const check = (ok, n, d) => { if (!ok) failed++; log(ok, n, d) }
const dir = mkdtempSync(path.join(os.tmpdir(), 'mm-img-retouch-'))
const fixture = path.join(dir, 'textured.png')
{
  const w = 640, h = 480, raw = Buffer.alloc(w * h * 3)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 3, tile = ((x >> 5) + (y >> 5)) & 1
    raw[o] = tile ? 230 : 30 + (x * 120) / w; raw[o + 1] = tile ? 200 : 60 + (y * 140) / h; raw[o + 2] = tile ? 60 : 160
  }
  await sharp(raw, { raw: { width: w, height: h, channels: 3 } }).png().toFile(fixture)
}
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
const pick = (testId, value) => app.ev(`
  const sel = document.querySelector('[data-testid="${testId}"] select, select[data-testid="${testId}"]');
  if (!sel) return false;
  sel.value = ${JSON.stringify(value)};
  sel.dispatchEvent(new Event('change', { bubbles: true }));
  return sel.value === ${JSON.stringify(value)};
`)
// Drag across the picture from (fx0,fy0) to (fx1,fy1), as fractions of the overlay, with real mouse input.
const drag = async (fx0, fy0, fx1, fy1) => {
  const io = await realInput()
  try {
    const r = await app.ev(`const e = document.querySelector('[data-testid="retouch-overlay"]'); if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height }`)
    if (!r) return false
    const at = (f, g) => ({ x: r.l + r.w * f, y: r.t + r.h * g })
    const a = at(fx0, fy0), b = at(fx1, fy1)
    await io.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: a.x, y: a.y, button: 'none', buttons: 0 })
    await io.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: a.x, y: a.y, button: 'left', buttons: 1, clickCount: 1 })
    for (let i = 1; i <= 8; i++) await io.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: a.x + ((b.x - a.x) * i) / 8, y: a.y + ((b.y - a.y) * i) / 8, button: 'left', buttons: 1 })
    await io.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: b.x, y: b.y, button: 'left', buttons: 0, clickCount: 1 })
    await wait(1200)
    return true
  } finally { io.close() }
}
const previewSrc = () => app.ev(`
  const i = document.querySelector('[data-testid="image-preview"]');
  if (!i || !i.naturalWidth) return 0;
  const c = document.createElement('canvas'); c.width = 48; c.height = 36;
  const g = c.getContext('2d'); g.drawImage(i, 0, 0, 48, 36);
  const d = g.getImageData(0, 0, 48, 36).data;
  let h = 0; for (let k = 0; k < d.length; k++) h = (h * 31 + d[k]) >>> 0;
  return h;
`)
const entries = () => app.ev(`return document.querySelectorAll('[data-testid="rt-entry"]').length`)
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
    await wait(200)
    await io.key('Enter', 'Enter', 13, 0, '\r')
    await wait(1500)
  } finally { io.close() }
  check(await clickSel('[data-testid="image-open"]'), 'Open picture clicked')
  await wait(2000)
  const base = await previewSrc()
  check(await clickSel('[data-testid="qe-tab-retouch"]'), 'Retouch tab opens')
  check(!!(await app.ev(`return !!document.querySelector('[data-testid="qe-retouch"]')`)), 'retouch panel shows')
  const fit = await app.ev(`const tabs = document.querySelector('.image-edit-panel .ui-tabs'); const last = document.querySelector('[data-testid="qe-tab-retouch"]'); const panel = document.querySelector('.image-edit-panel'); if (!tabs || !last || !panel) return null; const t = tabs.getBoundingClientRect(), l = last.getBoundingClientRect(), p = panel.getBoundingClientRect(); return { tabsRight: t.right, lastRight: l.right, panelRight: p.right, tabsScroll: tabs.scrollWidth - tabs.clientWidth, pageScroll: document.documentElement.scrollWidth - document.documentElement.clientWidth }`)
  check(!!fit && fit.lastRight <= fit.panelRight + 0.5 && fit.tabsScroll <= 1 && fit.pageScroll <= 0, 'five tabs fit the panel, no horizontal scrollbar', fit)
  check(await pick('rt-tool', 'clone'), 'Clone tool chosen')
  check(!(await app.ev(`return !!document.querySelector('[data-testid="qe-retouch"] .ui-hint')`)), 'no permanent hint paragraph in the tab')
  {
    const io = await realInput()
    try {
      const r = await app.ev(`const b = document.querySelector('[data-testid="retouch-overlay"]').getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height }`)
      await io.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r.l + r.w * 0.5, y: r.t + r.h * 0.5, button: 'none', buttons: 0 })
      await wait(400)
      const ring = await app.ev(`const c = document.querySelector('[data-testid="retouch-brush-ring"] circle'); const s = document.querySelector('[data-testid="retouch-overlay"] svg'); if (!c || !s) return null; const b = c.getBoundingClientRect(); return { w: b.width, h: b.height, aspect: s.getBoundingClientRect().width / s.getBoundingClientRect().height }`)
      check(!!ring && Math.abs(ring.w - ring.h) < 1.5 && ring.w > 4 && Math.abs(ring.aspect - 1) > 0.05, 'hover brush ring exists and is round on a non-square picture', ring)
    } finally { io.close() }
  }
  check(await pick('rt-tool', 'dodge'), 'Dodge tool chosen')
  check(await drag(0.15, 0.3, 0.55, 0.35), 'stroke dragged on the picture')
  check((await entries()) === 1, 'one stroke in the list', await entries())
  const dodged = await previewSrc()
  check(dodged > 0 && dodged !== base, 'preview changes with the dodge stroke', { base, dodged })
  check(await clickSel('[data-testid="rt-undo"]'), 'Undo last stroke clicked')
  await wait(900)
  check((await entries()) === 0, 'undo removes the stroke', await entries())
  check((await previewSrc()) === base, 'preview is back to the original')
  check(await pick('rt-tool', 'blur'), 'Blur tool chosen')
  check(await drag(0.2, 0.6, 0.7, 0.65), 'blur stroke dragged')
  check(await pick('rt-tool', 'burn'), 'Burn tool chosen')
  check(await drag(0.2, 0.25, 0.6, 0.25), 'burn stroke dragged')
  check((await entries()) === 2, 'two strokes in the list', await entries())
  await app.shot(path.join(shotsDir, 'image-retouch-mirage-1366x768.png'))
  for (const t of [{ n: 'light', skin: 'light', theme: 'light' }, { n: 'hc', skin: 'mirage', theme: 'dark', contrast: true }]) {
    await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`)
    await app.shot(path.join(shotsDir, `image-retouch-${t.n}-1366x768.png`))
  }
  check(await clickSel('[data-testid="qe-reset"]'), 'Reset edits clicked')
  check((await entries()) === 0, 'reset clears the strokes', await entries())
} catch (e) {
  failed++
  console.log('FAIL exception', String(e).slice(0, 600))
} finally {
  await app.stop()
}
console.log(failed ? `FAILED ${failed}` : 'ALL PASS')
process.exit(failed ? 1 : 0)
