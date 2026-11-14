// check: oneoff owner=ux-clip-alternates-badge retire-after=never
// UIREVIEW-UX-clip-alternates-b: stacked-edge badge on a Video timeline clip with 3 choices, all 7 themes, and Alt+] while the transport plays.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-clip-alternates-badge.mjs
// PNG: planning/app/shots/ux-clip-alternates-<theme>-1366x768.png. Isolated data under %TEMP% (startFresh).
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => {
  results.push({ name, pass: !!pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '').slice(0, 600))
}
const THEMES = [
  { id: 'mirage', skin: 'mirage', theme: 'dark' }, { id: 'studio', skin: 'studio', theme: 'dark' }, { id: 'hardware', skin: 'hardware', theme: 'dark' },
  { id: 'light', skin: 'mirage', theme: 'light' }, { id: 'gray', skin: 'gray', theme: 'dark' }, { id: 'pink', skin: 'pink', theme: 'dark' }, { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' },
]
let app
try {
  app = await startFresh({ port: 9396, env: { MM_TEST_WINDOW_SIZE: '1366x768' } })
  const media = ['videos/clip01.mp4', 'videos/clip01.mp4', 'images/photo01.png']
  const file = await app.makeProject({
    name: 'altbadge', sceneLength: 6,
    panels: media.map((m, i) => ({ rect: { x: 0, y: i / 3, w: 1, h: 1 / 3 }, media: m, mediaInfo: m.endsWith('.mp4') ? { width: 640, height: 360, naturalDuration: 6 } : undefined })),
  })
  // Stack two alternates behind the first panel's clip (the project file is plain JSON; the app loads it as the user would).
  const p = JSON.parse(readFileSync(file, 'utf8'))
  const clip = p.arrangement.scenes[0].panels[0].clips[0]
  clip.alts = [{ id: 'a1', sourceId: 'h1m1' }, { id: 'a2', sourceId: 'h1m2' }]
  writeFileSync(file, JSON.stringify(p))
  await app.open(file)
  await wait(3000)

  const state = () => app.ev(`const c = window.__mmPreview?.project?.arrangement?.scenes?.[0]?.panels?.[0]?.clips?.[0]; return c ? { src: c.sourceId, alts: (c.alts ?? []).map((a) => a.sourceId) } : null`)
  const s0 = await state()
  rec('project loaded with 2 alternates on the first clip (3 choices)', s0 && s0.alts.length === 2, s0)

  // The timeline is editable in Advanced mode (Quick is the guided view).
  await app.ev(`[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced')?.click(); await new Promise((r) => setTimeout(r, 1500)); return 1`)
  // Row size L (tall rows) so the stacked edge can draw (it needs rowH >= 14, the [n] mark rowH >= 18).
  const rowSize = await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'L'); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  rec('row size L button clicked', rowSize, rowSize)

  // Select the first clip with a REAL mouse click (CDP) in the first row.
  const target = (await app.targets())[0]
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  let id = 0
  const pend = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); pend.get(m.id)?.(m) }
  await new Promise((r) => (ws.onopen = r))
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })
  if (process.env.MM_TEST_WINDOW_MODE === 'foreground') await send('Page.bringToFront')
  const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1 })
  const sel = await app.ev(`const sc = document.querySelector('.tl-scroll'); if (!sc) return null; const r = sc.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }`)
  rec('timeline canvas present', !!sel, sel)
  if (sel) {
    for (const dy of [34, 44, 56, 70]) {
      const x = sel.x + 400, y = sel.y + dy
      await mouse('mouseMoved', x, y); await mouse('mousePressed', x, y); await mouse('mouseReleased', x, y)
      await wait(300)
      if (await app.ev(`return document.querySelectorAll('[data-testid="timeline-trim-start"]').length > 0`)) break
    }
  }
  // Ctrl+A selects every clip (only the first has alternates); the command table binds it on the timeline.
  await app.ev(`const o = { key: 'a', code: 'KeyA', ctrlKey: true, bubbles: true, cancelable: true }; document.body.dispatchEvent(new KeyboardEvent('keydown', o)); return true`)
  await wait(400)
  rec('clips selected (trim grips present)', await app.ev(`return document.querySelectorAll('[data-testid="timeline-trim-start"]').length > 0`), null)

  // Shots in every theme.
  for (const t of THEMES) {
    await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 600)); return true`)
    await app.shot(path.join(shotsDir, `ux-clip-alternates-${t.id}-1366x768.png`))
  }
  // FIX-UX-clip-alternates-badge-review: the same clip unselected (no trim grip) in mirage, light, hc; then small rows (edge only).
  const setTheme = (t) => app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 600)); return true`)
  await app.ev(`document.querySelector('.tl-scroll')?.focus(); const o = { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }; (document.querySelector('.tl-scroll') ?? document.body).dispatchEvent(new KeyboardEvent('keydown', o)); return true`)
  await wait(400)
  const unselected = await app.ev(`return document.querySelectorAll('[data-testid="timeline-trim-start"]').length === 0`)
  rec('selection cleared (no trim grips) for the unselected shots', unselected, null)
  for (const t of THEMES.filter((x) => ['mirage', 'light', 'hc'].includes(x.id))) {
    await setTheme(t)
    await app.shot(path.join(shotsDir, `ux-clip-alternates-unselected-${t.id}-1366x768.png`))
  }
  await setTheme(THEMES[0])
  const small = await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'S'); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  rec('row size S button clicked', small, small)
  await app.shot(path.join(shotsDir, 'ux-clip-alternates-rows-s-1366x768.png'))
  await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'L'); b?.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  if (sel) {
    for (const dy of [34, 44, 56, 70]) {
      const x = sel.x + 400, y = sel.y + dy
      await mouse('mouseMoved', x, y); await mouse('mousePressed', x, y); await mouse('mouseReleased', x, y)
      await wait(300)
      if (await app.ev(`return document.querySelectorAll('[data-testid="timeline-trim-start"]').length > 0`)) break
    }
  }
  await app.ev(`const o = { key: 'a', code: 'KeyA', ctrlKey: true, bubbles: true, cancelable: true }; document.body.dispatchEvent(new KeyboardEvent('keydown', o)); return true`)
  await wait(400)
  rec('clips re-selected before Alt+]', await app.ev(`document.querySelector('.tl-scroll')?.focus(); return document.querySelectorAll('[data-testid="timeline-trim-start"]').length > 0`), null)

  // Alt+] with the transport playing: picture source changes, transport keeps playing.
  const playing = () => app.ev(`return !!document.querySelector('[aria-label="Pause"], [title^="Pause"]')`)
  await app.ev(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true })); return true`)
  await wait(800)
  const undoOff = () => app.ev(`const b = document.querySelector('button[aria-label="Undo"], button[title="Undo"]'); return b ? (b.disabled || b.getAttribute('aria-disabled') === 'true') : null`)
  const before = await state()
  const undoBefore = await undoOff()
  const wasPlaying = await playing()
  // Real key event through CDP (Alt = modifier 1), as a user's keyboard would deliver it.
  const kp = { key: ']', code: 'BracketRight', windowsVirtualKeyCode: 221, modifiers: 1 }
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...kp })
  await send('Input.dispatchKeyEvent', { type: 'keyUp', ...kp })
  await wait(600)
  const after = await state()
  const stillPlaying = await playing()
  rec('Alt+] while playing: transport was playing', wasPlaying, { wasPlaying })
  const undoAfter = await undoOff()
  await app.shot(path.join(shotsDir, 'ux-clip-alternates-after-altnext-1366x768.png'))
  rec('Alt+] while playing: edit happened (preview project source changed, or Undo became enabled)', (before && after && before.src !== after.src) || (undoBefore === true && undoAfter === false), { before, after, undoBefore, undoAfter })
  rec('Alt+] while playing: transport still playing', wasPlaying && stillPlaying, { stillPlaying })
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  console.log(JSON.stringify({ pass: results.every((r) => r.pass), n: results.length, failed: results.filter((r) => !r.pass).length }))
  process.exit(results.every((r) => r.pass) ? 0 : 1)
}
