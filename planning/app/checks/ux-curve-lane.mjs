// UX-shared-curve-editor-b cp1/cp3/cp5: the shared curve lane in the Video keyframe lane (same drag / box-select / menu as before)
// and in the Music Studio arrangement automation lanes (drag a point, undo restores it; double-click adds one; copy/paste;
// Delete removes). Real CDP mouse and key events. PNGs: planning/app/shots/ux-curve-lane-{video,music}-<theme>-1440x900.png
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-curve-lane.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')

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
let ws
try {
  app = await startFresh({ port: 9399, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1440x900' } })
  const setTheme = (t) => app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`)
  const connect = async () => {
    ws?.close()
    const target = (await app.targets())[0]
    ws = new WebSocket(target.webSocketDebuggerUrl)
    let id = 0
    const pend = new Map()
    ws.onmessage = (e) => { const m = JSON.parse(e.data); pend.get(m.id)?.(m) }
    await new Promise((r) => (ws.onopen = r))
    const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
    await send('Emulation.setFocusEmulationEnabled', { enabled: true })
    await send('Page.bringToFront')
    return send
  }
  let send = await connect()
  const mouse = (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: type === 'mouseMoved' ? 0 : 1, ...extra })
  const drag = async (x0, y0, x1, y1) => {
    await mouse('mouseMoved', x0, y0); await mouse('mousePressed', x0, y0)
    for (let i = 1; i <= 6; i++) await mouse('mouseMoved', x0 + ((x1 - x0) * i) / 6, y0 + ((y1 - y0) * i) / 6, { buttons: 1 })
    await mouse('mouseReleased', x1, y1); await wait(300)
  }
  const click = async (x, y, extra = {}) => { await mouse('mouseMoved', x, y); await mouse('mousePressed', x, y, extra); await mouse('mouseReleased', x, y, extra); await wait(250) }
  const key = async (k, code, vk, modifiers = 0) => {
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: k, code, windowsVirtualKeyCode: vk, modifiers })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk, modifiers })
    await wait(300)
  }
  const rects = (sel) => app.ev(`return [...document.querySelectorAll(${JSON.stringify(sel)})].map((e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, left: r.left, top: r.top, w: r.width, h: r.height, sel: e.classList.contains('selected') } })`)

  // ---------- Part A: Video keyframe lane (cp1: behaviour unchanged) ----------
  const file = await app.makeProject({ name: 'curvelane', sceneLength: 6, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4', mediaInfo: { kind: 'video', width: 640, height: 360, naturalDuration: 8 } }] })
  const proj = JSON.parse(readFileSync(file, 'utf8'))
  const e0 = { k: 'linear' }
  proj.arrangement.scenes[0].panels[0].clips[0].kf = { volume: [{ t: 1, v: -6, e: e0 }, { t: 2, v: -12, e: e0 }, { t: 3, v: 0, e: e0 }] }
  writeFileSync(file, JSON.stringify(proj))
  await app.open(file)
  await wait(2500)
  await app.ev(`[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced')?.click(); await new Promise((r) => setTimeout(r, 1500)); return 1`)
  send = await connect()
  await app.ev(`const sc = window.__mmPreview.project.arrangement.scenes[0]; const p = sc.panels[0]; window.__mmSel.set([sc.id + '/' + p.id + '/' + p.clips[0].id]); return 1`)
  await wait(900)
  const keys = () => app.ev(`const c = window.__mmPreview.project.arrangement.scenes[0].panels[0].clips[0]; return (c.kf?.volume ?? []).map((k) => +k.t.toFixed(3))`)
  let d = await rects('.kf-track .kf-key')
  rec('keyframe lane shows 3 diamonds', d.length === 3, d.length)
  if (d.length === 3) {
    const before = await keys()
    await drag(d[1].x, d[1].y, d[1].x + 40, d[1].y)
    const after = await keys()
    const info = await app.ev(`return { head: document.querySelector('.kf-head-info')?.textContent, selected: document.querySelectorAll('.kf-key.selected').length, pps: document.querySelector('.kf-key')?.style.left }`)
    rec('dragging a keyframe moves it (time changed, 3 keys)', after.length === 3 && after[1] !== before[1], { before, after, info, from: d[1] })
    d = await rects('.kf-track .kf-key')
    const track = (await rects('.kf-track'))[0]
    await drag(track.left + 2, track.top + 1, d[2].x + 12, track.top + track.h - 1)
    const selected = (await rects('.kf-track .kf-key.selected')).length
    rec('box-select on empty space selects the keys inside', selected >= 2, selected)
    d = await rects('.kf-track .kf-key')
    await mouse('mouseMoved', d[0].x, d[0].y); await mouse('mousePressed', d[0].x, d[0].y, { button: 'right', buttons: 2 }); await mouse('mouseReleased', d[0].x, d[0].y, { button: 'right' }); await wait(400)
    const menu = await app.ev(`return [...document.querySelectorAll('[role^="menuitem"]')].map((x) => x.textContent.trim())`)
    rec('right-click opens easing presets, Custom curve, Copy, Paste, Delete', menu.some((m) => /Custom curve/.test(m)) && menu.some((m) => /^Copy/.test(m)) && menu.some((m) => /^Paste/.test(m)) && menu.some((m) => /^Delete/.test(m)), menu)
    await key('Escape', 'Escape', 27)
  }
  for (const t of THEMES) {
    await setTheme(t)
    await app.shot(path.join(shotsDir, `ux-curve-lane-video-${t.id}-1440x900.png`))
  }
  await setTheme(THEMES[0])

  // ---------- Part B: Music Studio automation lanes (cp3) ----------
  ws?.close()
  await app.stop()
  app = await startFresh({ port: 9399, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1440x900' } })
  const mfile = app.path('curve-lane-music.montage.json')
  const project = JSON.parse(readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
  const music = starterMusicSection({})
  const sr = music.sampleRate ?? 48000
  music.automation = [
    { id: 'auto-vol', prop: 'volume', target: music.tracks[0].id, anchor: 'absolute', points: [{ pos: 0, v: -12, e: e0 }, { pos: sr * 3, v: 0, e: e0 }, { pos: sr * 6, v: -6, e: e0 }, { pos: sr * 10, v: -18, e: e0 }] },
    { id: 'auto-pan', prop: 'pan', target: music.tracks[1].id, anchor: 'musical', points: [{ pos: 0, v: -1, e: e0 }, { pos: 960, v: 1, e: e0 }, { pos: 1920, v: 0, e: e0 }] }
  ]
  project.music = music
  writeFileSync(mfile, JSON.stringify(project))
  await app.open(mfile, { music: true })
  await app.ev(`const b = document.querySelector('[data-studio="music"]'); if (b) { b.click(); return 'switch' } const t = [...document.querySelectorAll('button')].find((x) => /^Video\\s*▾?$/.test(x.textContent.trim())); if (t) { t.click(); await new Promise((r) => setTimeout(r, 300)); [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^Music Studio/.test(x.textContent.trim()))?.click(); return 'menu' } window.dispatchEvent(new KeyboardEvent('keydown', { key: '2', code: 'Digit2', ctrlKey: true, altKey: true, bubbles: true })); return 'key'`)
  await wait(3000)
  send = await connect()
  // The music section is not mirrored on __mmPreview in the Music Studio: read the points the way a user does, from the diamonds.
  const PROP = { 'auto-vol': 'volume', 'auto-pan': 'pan' }
  const labels = (id) => app.ev(`return [...document.querySelectorAll('[data-prop="${PROP[id]}"] .kf-key')].map((e) => e.getAttribute('aria-label'))`)
  const times = (ls) => ls.map((l) => +/at ([\d.]+) s/.exec(l)[1])
  const curve = async (id) => times(await labels(id))
  const undo = async () => { await app.ev(`document.querySelector('button[aria-label="Undo"], button[title^="Undo"]')?.click(); return 1`); await wait(600) }
  const lanes = await app.ev(`return document.querySelectorAll('[data-testid="arr-automation-lane"] .kf-track').length`)
  rec('two automation lanes use the shared curve lane', lanes === 2, lanes)
  let vk = await rects('[data-prop="volume"] .kf-key')
  rec('volume lane shows 4 diamonds', vk.length === 4, vk.length)
  if (vk.length === 4) {
    const before = await curve('auto-vol')
    await drag(vk[1].x, vk[1].y, vk[1].x + 60, vk[1].y)
    const moved = await curve('auto-vol')
    rec('dragging an automation point moves it, still 4 points, sorted', moved?.length === 4 && moved[1] !== before[1] && moved.every((p, i) => i === 0 || p > moved[i - 1]), { before, moved })
    await undo()
    const restored = await curve('auto-vol')
    rec('one Undo restores the point', JSON.stringify(restored) === JSON.stringify(before), { before, restored })

    const lane = (await rects('[data-prop="volume"] .kf-track'))[0]
    await mouse('mouseMoved', lane.left + 300, lane.top + 8); await mouse('mousePressed', lane.left + 300, lane.top + 8); await mouse('mouseReleased', lane.left + 300, lane.top + 8)
    await mouse('mousePressed', lane.left + 300, lane.top + 8, { clickCount: 2 }); await mouse('mouseReleased', lane.left + 300, lane.top + 8, { clickCount: 2 }); await wait(500)
    const added = await curve('auto-vol')
    rec('double-click on the lane adds a point', added?.length === 5, added)
    await undo()
    rec('Undo removes the added point', (await curve('auto-vol'))?.length === 4, await curve('auto-vol'))

    vk = await rects('[data-prop="volume"] .kf-key')
    await click(vk[2].x, vk[2].y)
    await key('c', 'KeyC', 67, 2)
    rec('Ctrl+C on a selected point copies it (note shown)', await app.ev(`return /Copied 1 point/.test(document.querySelector('[data-prop="volume"] .kf-note')?.textContent ?? '')`), null)
    await key('Delete', 'Delete', 46)
    rec('Delete removes the selected point', (await curve('auto-vol'))?.length === 3, await curve('auto-vol'))
    await undo()
    rec('Undo brings it back', (await curve('auto-vol'))?.length === 4, await curve('auto-vol'))
    // Right-click menu with easing presets on a musical-anchored (pan) point.
    const pk = await rects('[data-prop="pan"] .kf-key')
    rec('pan lane (musical anchor) shows 3 diamonds', pk.length === 3, pk.length)
    if (pk.length === 3) {
      await mouse('mouseMoved', pk[1].x, pk[1].y); await mouse('mousePressed', pk[1].x, pk[1].y, { button: 'right', buttons: 2 }); await mouse('mouseReleased', pk[1].x, pk[1].y, { button: 'right' }); await wait(400)
      const menu = await app.ev(`return [...document.querySelectorAll('[role^="menuitem"]')].map((x) => x.textContent.trim())`)
      rec('easing menu opens on an automation point', menu.some((m) => /Custom curve/.test(m)) && menu.some((m) => /^Delete point/.test(m)), menu)
      const panBefore = await curve('auto-pan')
      await app.ev(`const i = [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^Hold/i.test(x.textContent.trim())); i?.click(); await new Promise((r) => setTimeout(r, 500)); return !!i`)
      const hold = await labels('auto-pan')
      rec('choosing an easing changes the point and keeps its position', hold.some((l) => /Hold/i.test(l)) && JSON.stringify(times(hold)) === JSON.stringify(panBefore), { hold, panBefore })
      await undo()
    }
  }
  for (const t of THEMES) {
    await setTheme(t)
    await app.shot(path.join(shotsDir, `ux-curve-lane-music-${t.id}-1440x900.png`))
  }
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  ws?.close()
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'ux-curve-lane-results.json'), JSON.stringify(results, null, 1))
  console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
