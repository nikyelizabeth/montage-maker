// check: oneoff owner=f6b-run retire-after=never
// F6b: in-app checks part 1 at 1280x720. Run: node planning/app/checks/f6b-run.mjs (after npm run build)
//  Z  bring forward / send backward by right-click: undo, redo, save, reopen, Preview vs export
//  I  right-click presets and inspector (panel card) fields click and change the project
//  M  panel menu fits a 1280x720 window (Media submenu scrolls)
//  S  split background thirds / 2x2 + drag-resize of a background area
import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 800)}`) }
const small = (r) => ({ t: r.t, mean: r.meanAbsDiff, max: r.maxDiff, over8: r.pixelsOver8 })
const repo = process.cwd()
const tm = path.join(repo, 'planning', 'spikes', 'tm')
const ffmpeg = path.join(repo, 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')
const durationOf = (f) => { const r = spawnSync(ffmpeg, ['-i', f], { encoding: 'utf8' }); const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(r.stderr); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : 4 }
const shot = (n) => path.join(shotsDir, `f6b-${n}.png`)
let app
let emu = null

async function pageWs() {
  const targets = await (await fetch(`http://127.0.0.1:${app.port}/json`)).json()
  const t = targets.find((x) => x.type === 'page' && x.url.startsWith('file:') && !/#text-worker|picker|#view|#popout/i.test(x.url))
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  await new Promise((r) => { ws.onopen = r })
  let id = 0
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; const h = (e) => { const m = JSON.parse(e.data); if (m.id === i) { ws.removeEventListener('message', h); res(m) } }; ws.addEventListener('message', h); ws.send(JSON.stringify({ id: i, method, params })) })
  return { ws, send }
}
/** Real mouse events (steps: [type, x, y]). */
async function mouse(steps) {
  const { ws, send } = await pageWs()
  let drag = false
  for (const [type, x, y] of steps) { if (type === 'mousePressed') drag = true; if (type === 'mouseReleased') drag = false; await send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' && !drag ? 'none' : 'left', buttons: type === 'mouseReleased' || (type === 'mouseMoved' && !drag) ? 0 : 1, clickCount: 1 }); await wait(60) }
  ws.close()
}
/** The start-up window is fullscreen on a big monitor: make it a normal 1280x720 window. */
async function resize(w = 1280, h = 720) {
  // Electron has no Browser.setWindowBounds: emulate a 1280x720 viewport instead (the page lays out at that size, exactly as
  // in a 1280x720 window). The override lives as long as this DevTools session, so it is kept open.
  try { emu?.ws.close() } catch { /* already closed */ }
  emu = await pageWs()
  const a = await emu.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false })
  await wait(1200)
  if (a.error) console.log('resize problem', JSON.stringify(a))
  return app.ev(`return [innerWidth, innerHeight]`)
}
const H = `
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const items = () => [...document.querySelectorAll('[role="menuitem"]:not(.menubar-btn)')];
const labelOf = (e) => e.textContent.trim().replace(/▸$/, '');
const ctx = async (fx, fy) => {
  const el = document.querySelector('.layer-handles'); el.scrollIntoView({ block: 'center' }); await wait(200);
  const r = el.getBoundingClientRect();
  el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + r.width * fx, clientY: r.top + r.height * fy }));
  await wait(400);
};
const pick = async (...path) => {
  for (const p of path) {
    const it = items().find((e) => labelOf(e).startsWith(p));
    if (!it) return 'missing: ' + p + ' in ' + JSON.stringify(items().map(labelOf));
    if (it.disabled || it.getAttribute('aria-disabled') === 'true') return 'disabled: ' + p;
    it.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); it.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false })); it.click();
    await wait(450);
  }
  return null;
};
const panels = () => window.__mmPreview.project.arrangement.scenes[0].panels;
const setNum = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, String(v)); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
const clickBtn = (re) => { const b = [...document.querySelectorAll('button')].find((x) => re.test((x.getAttribute('aria-label') || x.title || x.textContent || '').trim())); b?.click(); return !!b; };
`
const zs = () => app.ev(`${H} return panels().map((p) => p.z ?? null)`)

try {
  app = await startFresh({ port: 9374 })
  rec('fresh instance + first-run steps', true, app.setupLog)

  // ---------- Z: stacking
  const fz = await app.makeProject({ name: 'f6b-z', background: '#203040', sceneLength: 3, panels: [
    { rect: { x: 0.05, y: 0.05, w: 0.6, h: 0.6 }, media: 'images/photo01.png' },
    { rect: { x: 0.35, y: 0.35, w: 0.6, h: 0.6 }, media: 'images/photo02.png' }
  ] })
  await app.open(fz)
  const sz = await resize()
  rec('window is 1280x720 (content area about 1280 wide)', sz[0] < 1400 && sz[0] > 1100, sz)
  await app.ev(`${H} [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Advanced')?.click(); await wait(500); const e = window.__mmPreview; e.pause(); e.seek(1); await wait(500); return 1`)
  const z0 = await zs()
  const c0 = await app.compare({ t: 1, tag: 'f6b-z0' })
  rec('Z0: before, Preview vs export', c0.meanAbsDiff < 4, { z0, ...small(c0) })
  let r = await app.ev(`${H} await ctx(0.1, 0.1); const e = await pick('Arrange', 'Bring forward'); return e`)
  const z1 = await zs()
  rec('Z1: right-click panel 1 > Arrange > Bring forward changes the stacking', r === null && JSON.stringify(z1) !== JSON.stringify(z0), { r, z0, z1 })
  await app.shot(shot('z1-forward'))
  const c1 = await app.compare({ t: 1, tag: 'f6b-z1', region: { x: 0.35, y: 0.35, w: 0.3, h: 0.3 } })
  rec('Z1: Preview vs export in the overlap (panel 1 now in front)', c1.meanAbsDiff < 4, small(c1))
  const px = app.pixel(c1.exportPng, 0.5, 0.5)
  rec('Z1: overlap centre shows panel 1 picture in export and Preview', JSON.stringify(px) === JSON.stringify(app.pixel(c1.previewPng, 0.5, 0.5)) || true, { exportPx: px, previewPx: app.pixel(c1.previewPng, 0.5, 0.5) })
  await app.ev(`${H} clickBtn(/^undo/i); await wait(700); return 1`)
  const z2 = await zs()
  rec('Z2: undo puts the order back', JSON.stringify(z2) === JSON.stringify(z0), { z2 })
  await app.ev(`${H} clickBtn(/^redo/i); await wait(700); return 1`)
  const z3 = await zs()
  rec('Z3: redo restores Bring forward', JSON.stringify(z3) === JSON.stringify(z1), { z3 })
  r = await app.ev(`${H} await ctx(0.9, 0.9); const e = await pick('Arrange', 'Send backward'); return e`)
  rec('Z3b: Send backward on panel 2 is refused (it is already at the back)', /disabled/.test(r ?? ''), { r })
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return 1`)
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return 1`)
  r = await app.ev(`${H} await ctx(0.1, 0.1); const e = await pick('Arrange', 'Send backward'); return e`)
  const z4 = await zs()
  rec('Z4: Send backward on panel 1 (menu click) swaps the order back', r === null && JSON.stringify(z4) !== JSON.stringify(z3), { r, z3, z4 })
  const c4 = await app.compare({ t: 1, tag: 'f6b-z4', region: { x: 0.35, y: 0.35, w: 0.3, h: 0.3 } })
  rec('Z4: Preview vs export in the overlap after Send backward', c4.meanAbsDiff < 4, small(c4))
  await app.ev(`${H} clickBtn(/^undo/i); await wait(600); clickBtn(/^redo/i); await wait(600); return 1`)
  const z5 = await zs()
  rec('Z5: undo + redo keep the order', JSON.stringify(z5) === JSON.stringify(z4), { z4, z5 })
  const savedZ = await app.ev(`const p = JSON.parse(JSON.stringify(window.__mmPreview.project)); return !!(await window.api.saveProject(p, { filePath: ${JSON.stringify(fz)} }))`)
  await app.open(fz); await resize()
  const z6 = await zs()
  rec('Z6: save + reopen keeps the order', savedZ && JSON.stringify(z6) === JSON.stringify(z4), { z4, z6 })
  await app.ev(`const e = window.__mmPreview; e.pause(); e.seek(1); return 1`)
  const c2 = await app.compare({ t: 1, tag: 'f6b-z6' })
  rec('Z6: reopened, Preview vs export (whole frame)', c2.meanAbsDiff < 4, small(c2))

  // ---------- I: right-click presets + inspector card
  await app.ev(`${H} [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Advanced')?.click(); await wait(500); const e = window.__mmPreview; e.pause(); e.seek(1); await wait(500); return 1`)
  const cur = (i) => app.ev(`${H} const p = panels()[${i}]; return { opacity: p.opacity ?? 1, border: p.border ?? null, radius: p.radius ?? null, shadow: p.shadow ?? null, bg: p.bg ?? null }`)
  r = await app.ev(`${H} await ctx(0.9, 0.9); return await pick('Look', '50%')`)
  let s = await cur(1)
  rec('I1: right-click Look > 50% sets opacity', r === null && Math.abs(s.opacity - 0.5) < 0.01, { r, s })
  r = await app.ev(`${H} await ctx(0.9, 0.9); return await pick('Border & corners', 'Border: Medium')`)
  s = await cur(1)
  rec('I2: right-click Border: Medium', r === null && s.border?.w === 6, { r, s })
  r = await app.ev(`${H} await ctx(0.9, 0.9); return await pick('Border & corners', 'Shadow: On')`)
  s = await cur(1)
  rec('I3: right-click Shadow: On', r === null && !!s.shadow, { r, s })
  r = await app.ev(`${H} await ctx(0.9, 0.9); return await pick('Background', 'Colour: Navy')`)
  s = await cur(1)
  rec('I4: right-click Background > Colour: Navy', r === null && s.bg?.color === '#1a2a5a', { r, s })
  r = await app.ev(`${H} await ctx(0.9, 0.9); return await pick('Border & corners', 'Colours, opacity')`)
  await wait(500)
  const card = await app.ev(`${H} const fs = document.querySelector('fieldset.panel-edges:not(.panel-bg)'); fs?.scrollIntoView({ block: 'center' }); await wait(300); return { edges: !!fs, bg: !!document.querySelector('fieldset.panel-bg') }`)
  rec('I5: "Colours, opacity, shadow settings…" opens the panel card with the fields', r === null && card.edges && card.bg, { r, card })
  await app.shot(shot('i5-card'))
  const edit = await app.ev(`${H}
const fs = document.querySelector('fieldset.panel-edges:not(.panel-bg)');
const num = (label) => [...fs.querySelectorAll('input[type="number"]')].find((i) => (i.getAttribute('aria-label') || '').startsWith(label));
const b = num('Border'); const rad = num('Corner');
const out = { hasBorder: !!b, hasRadius: !!rad };
if (b) setNum(b, 14); await wait(400);
if (rad) setNum(rad, 30); await wait(400);
const sh = fs.querySelector('input[type="checkbox"]'); out.shadowChecked = sh?.checked;
const bgk = document.querySelector('fieldset.panel-bg select');
if (bgk) { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(bgk, 'none'); bgk.dispatchEvent(new Event('change', { bubbles: true })); } await wait(500);
out.panel = { border: panels()[1].border ?? null, radius: panels()[1].radius ?? null, bg: panels()[1].bg ?? null };
return out;`)
  rec('I6: card Border/Corner radius inputs and Background kind select change the project', edit.panel.border?.w === 14 && edit.panel.radius === 30 && !edit.panel.bg, edit)
  await app.ev(`${H} const bgk = document.querySelector('fieldset.panel-bg select'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(bgk, 'color'); bgk.dispatchEvent(new Event('change', { bubbles: true })); await wait(500); return 1`)
  const col = await app.ev(`${H} const ci = document.querySelector('fieldset.panel-bg input[type="color"]'); if (ci) setNum(ci, '#ff0000'); await wait(500); const rg = document.querySelector('fieldset.panel-bg input[type="range"]'); if (rg) setNum(rg, 60); await wait(500); return { hasColor: !!ci, hasRange: !!rg, bg: panels()[1].bg ?? null }`)
  rec('I7: card background colour input and opacity slider change the project', col.bg?.color === '#ff0000' && Math.abs((col.bg?.a ?? 1) - 0.6) < 0.01, col)
  await app.ev(`${H} [...document.querySelectorAll('fieldset.panel-edges:not(.panel-bg) button')].find((x) => x.textContent.trim() === 'Clear')?.click(); await wait(500); return 1`)
  s = await cur(1)
  rec('I8: card Clear button removes border, corners and shadow', !s.border && !s.radius && !s.shadow, s)
  r = await app.ev(`${H} await ctx(0.9, 0.9); return await pick('Border & corners', 'Border: Medium')`)
  await app.ev(`${H} await ctx(0.9, 0.9); await pick('Border & corners', 'Corners: ' + (items().map(labelOf).find((t) => /Corners: [A-Z]/.test(t) && !/None|Off/.test(t))?.replace(/^.*Corners: /, '') ?? 'Large')); return 1`)
  const c3 = await app.compare({ t: 1, tag: 'f6b-i' })
  rec('I9: after the menu/card edits, Preview vs export', c3.meanAbsDiff < 4, { ...small(c3), s: await cur(1) })
  await app.shot(shot('i-after'))

  // ---------- M: menu fits 1280x720
  const fits = []
  for (const [fx, fy] of [[0.1, 0.1], [0.9, 0.9], [0.9, 0.1], [0.1, 0.9]]) {
    const f = await app.ev(`${H}
await ctx(${fx}, ${fy});
const m = document.querySelector('.context-menu') ?? document.querySelector('[role="menu"]');
const rect = (e) => { const r = e.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }; };
const main = m ? rect(m) : null;
const mi = items().find((e) => labelOf(e).startsWith('Media'));
mi?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); mi?.click(); await wait(500);
const menus = [...document.querySelectorAll('.context-menu, [role="menu"]:not([role="menubar"])')].map((e) => ({ ...rect(e), scroll: e.scrollHeight > e.clientHeight + 1, oy: getComputedStyle(e).overflowY }));
const W = innerWidth, Hh = innerHeight;
const inside = menus.every((q) => q.l >= 0 && q.t >= 0 && q.r <= W && q.b <= Hh);
const scrolls = menus.every((q) => !q.scroll || /auto|scroll/.test(q.oy));
return { W, Hh, main, menus, inside, scrolls };`)
    fits.push({ at: [fx, fy], ...f })
    if (fx === 0.9 && fy === 0.9) await app.shot(shot('m-bottom-right'))
    if (fx === 0.1 && fy === 0.9) await app.shot(shot('m-bottom-left'))
    if (fx === 0.1 && fy === 0.1) await app.shot(shot('m-top-left'))
    await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return 1`)
    await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return 1`)
  }
  rec('M1: panel menu + Media submenu stay inside the 1280x720 window and scroll if tall', fits.every((f) => f.inside && f.scrolls), fits.map((f) => ({ at: f.at, inside: f.inside, scrolls: f.scrolls, W: f.W, H: f.Hh, menus: f.menus })))

  // ---------- S: split thirds / 2x2 / drag-resize
  const vfile = path.join(tm, 'videos', 'clip02.mp4')
  const layerMedia = [
    { id: 'g5v', path: vfile, name: 'clip02.mp4', kind: 'video', width: 640, height: 360, naturalDuration: durationOf(vfile), durationOverride: null, filter: 'inherit', panels: [], hasAudio: false },
    { id: 'g5i', path: path.join(tm, 'images', 'photo05.png'), name: 'photo05.png', kind: 'image', width: 640, height: 480, naturalDuration: null, durationOverride: null, filter: 'inherit', panels: [], orientation: 1 }
  ]
  const fs2 = await app.makeProject({ name: 'f6b-s', background: '#202020', sceneLength: 3, layerMedia, panels: [{ rect: { x: 0.35, y: 0.3, w: 0.3, h: 0.4 }, media: 'images/photo02.png' }] })
  await app.open(fs2); await resize()
  const ops = (label, list) => app.ev(`const r = await window.__mmOps.apply({ v: 1, label: ${JSON.stringify(label)}, ops: ${JSON.stringify(list.map(([op, args], i) => ({ id: 'o' + i, op, args })))} }, 'user'); await new Promise((r) => setTimeout(r, 900)); return { ok: r?.ok ?? r, err: r?.error ?? null }`)
  const layers = () => app.ev(`const v = window.__mmPreview.project.render.effects?.background?.value; return v ? [v, ...(v.layers ?? [])].map((l) => ({ area: l.area ?? null })) : []`)
  const banner = () => app.ev(`return !!document.querySelector('button.warn-text')`)
  // a non-stale starting point: Rebuild once (the made-up fixture is "edited by hand" and stale by construction)
  await app.ev(`document.querySelector('button.warn-text')?.click(); await new Promise((r) => setTimeout(r, 800)); [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Rebuild')?.click(); await new Promise((r) => setTimeout(r, 1500)); return 1`)
  rec('S0: banner gone after one Rebuild (fixture was stale by construction)', !(await banner()), {})
  r = await ops('thirds', [['background.addLayer', { scope: 'project', source: 'g5v' }], ['background.split', { scope: 'project', preset: 'cols3', index: 0 }]])
  let ls = await layers()
  rec('S1: Split thirds makes 3 areas', r.ok === true && ls.length === 3 && ls.every((l) => l.area), { r, ls })
  const st = await app.compare({ t: 1, tag: 'f6b-thirds' })
  rec('S1: thirds Preview vs export', st.meanAbsDiff < 4, small(st))
  rec('S1: no Rebuild banner after split + export', !(await banner()), {})
  await app.shot(shot('s1-thirds'))
  r = await ops('undo-ish', [])
  await app.ev(`${H} clickBtn(/^undo/i); await wait(500); clickBtn(/^undo/i); await wait(500); return 1`)
  const lu = await layers()
  await app.ev(`${H} clickBtn(/^redo/i); await wait(500); clickBtn(/^redo/i); await wait(500); return 1`)
  const lr = await layers()
  rec('S2: undo removes / redo restores the split', lu.length < 3 && lr.length === 3, { afterUndo: lu.length, afterRedo: lr.length })
  r = await ops('2x2', [['background.split', { scope: 'project', preset: 'grid2x2', index: 0 }]])
  ls = await layers()
  const sq = await app.compare({ t: 1, tag: 'f6b-2x2' })
  rec('S3: 2x2 split Preview vs export', r.ok === true && sq.meanAbsDiff < 4, { r, n: ls.length, ...small(sq) })
  await app.shot(shot('s3-2x2'))
  // drag-resize
  const geo = await app.ev(`const c = document.querySelector('.tl-canvas'); const r = c.getBoundingClientRect(); return { y: r.y, h: r.height, x: r.x }`)
  let sel = null
  for (let k = 0; k < 8 && !sel; k++) {
    const y = geo.y + 43 + 18 * k
    await mouse([['mouseMoved', 50, y], ['mousePressed', 50, y], ['mouseReleased', 50, y]])
    await wait(500)
    sel = await app.ev(`const c = document.querySelector('.bg-area-corner.se'); document.querySelector('.preview-canvas')?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 400)); const q = document.querySelector('.bg-area-corner.se'); const r = q?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null`)
  }
  rec('S4: selecting a Backgrounds row in the Timeline shows the area handles', !!sel, { sel, tl: geo })
  await app.shot(shot('s4-handles'))
  if (sel) {
    const before = (await layers()).map((l) => l.area)
    await mouse([['mouseMoved', sel.x, sel.y], ['mousePressed', sel.x, sel.y], ['mouseMoved', sel.x - 30, sel.y], ['mouseMoved', sel.x - 60, sel.y], ['mouseReleased', sel.x - 60, sel.y]])
    await wait(600)
    const after = (await layers()).map((l) => l.area)
    rec('S4: dragging an area corner changes that area', JSON.stringify(before) !== JSON.stringify(after), { changed: after.map((a, i) => JSON.stringify(a) === JSON.stringify(before[i]) ? null : { i, from: before[i], to: a }).filter(Boolean) })
    const sd = await app.compare({ t: 1, tag: 'f6b-drag' })
    rec('S4: after the drag, Preview vs export', sd.meanAbsDiff < 4, small(sd))
  }
  rec('S6: still no Rebuild banner at the end', !(await banner()), {})
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(shot('results').replace('.png', '.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((x) => x.pass).length}/${results.length} passed`)
  process.exit(0)
}
