// check: oneoff owner=TL-jl-dragb retire-after=never
// TL-jl-dragb: select the second of two clips, press the bottom band at the sound's end edge with the real mouse, drag +60 px,
// assert audioOut grew while the picture duration is unchanged, then one __mmTrim.undo() restores it. Shoots Mirage + Light.
// PNGs: planning/app/shots/ce-jl-drag-<theme>-1366x768.png
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/TL-jl-drag.mjs
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
const log = (ok, n, d) => console.log(ok ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? '').slice(0, 600))
let failed = 0
const check = (ok, n, d) => {
  log(ok, n, d)
  if (!ok) failed++
}
const THEMES = [
  { name: 'mirage', skin: 'mirage', theme: 'dark' },
  { name: 'light', skin: 'light', theme: 'light' }
]
const setTheme = (app, t) =>
  app.ev(
    `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; delete r.dataset.contrast; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`
  )
const second = (app) => app.ev(`const c = window.__mmPreview.project.arrangement.scenes[0].panels[0].clips[1]; return { audioIn: c.audioIn ?? 0, audioOut: c.audioOut ?? 0, duration: c.duration, start: c.start }`)
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

const app = await startFresh({ port: 9475, env: { MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_DPR: '1' } })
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
const select2 = (app) => app.ev(`const s = window.__mmPreview.project.arrangement.scenes[0]; const pa = s.panels[0]; window.__mmTrim.select([s.id + '/' + pa.id + '/' + pa.clips[1].id]); await new Promise((r) => setTimeout(r, 150)); return true`)
/** Real mouse drag in page coordinates: press at (x,y), move by dx in steps, release. */
const drag = async (io, x, y, dx) => {
  await io.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', buttons: 0 })
  await io.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 })
  for (let i = 1; i <= 6; i++) await io.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + (dx * i) / 6, y, button: 'left', buttons: 1 })
  await io.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x + dx, y, button: 'left', buttons: 0, clickCount: 1 })
  await wait(250)
}

try {
  const file = await app.makeProject({ name: 'tljld', sceneLength: 6, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4' }] })
  await app.open(file)
  await wait(2000)
  await app.ev(`
    const p = JSON.parse(JSON.stringify(window.__mmPreview.project))
    const pa = p.arrangement.scenes[0].panels[0]
    const c = pa.clips[0]
    pa.clips = [{ ...c, duration: 3, in: 1 }, { ...c, id: c.id + 'b', start: 3, duration: 3, in: 4 }]
    pa.itemCount = 2
    for (const m of p.media) if (m.kind === 'video') { m.hasAudio = true; m.naturalDuration = 10 }
    await window.api.saveProject(p, { filePath: ${JSON.stringify(file)} })
    return true`)
  await app.open(file)
  await wait(2500)
  await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => /^4\\s*Preview/.test(x.textContent.trim())); b?.click(); await new Promise((r) => setTimeout(r, 1200)); return !!b`)
  await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced'); b?.click(); await new Promise((r) => setTimeout(r, 900)); return !!b`)
  await select2(app)
  const before = await second(app)
  check(before.audioIn === 0 && before.audioOut === 0, 'a fresh clip has no J/L cut', before)

  const box = await app.ev(`const r = document.querySelector('.tl-scroll').getBoundingClientRect(); const el = document.querySelector('.tl-scroll'); return { left: r.left, top: r.top, w: el.clientWidth, h: el.clientHeight }`)
  console.log('scroller', JSON.stringify(box))
  const io = await realInput()
  // The end of the last clip sits at the right edge of the fit-zoomed timeline (24 px padding); scan the bottom band of the first row for the handle.
  let hit = null
  scan: for (let y = box.top + 30; y <= box.top + 100; y += 1) {
    for (const dx of [-24, -22, -26, -20]) {
      const x = box.left + box.w + dx
      await select2(app)
      await drag(io, x, y, 8)
      const now = await second(app)
      if (!same(now, before)) {
        if (now.audioOut > 0 && now.duration === before.duration) hit = { x, y }
        await app.ev(`window.__mmTrim.undo(); await new Promise((r) => setTimeout(r, 250)); return true`)
        const back = await second(app)
        if (!same(back, before)) console.log('INFO probe undo did not restore', JSON.stringify({ back, before }))
        if (hit) break scan
      }
    }
  }
  console.log('hit', JSON.stringify(hit))
  check(!!hit, 'the bottom band at the sound end edge starts a J/L drag', hit)
  if (hit) {
    await select2(app)
    await drag(io, hit.x, hit.y, 60)
    const after = await second(app)
    check(after.audioOut > 0.2 && after.duration === before.duration && after.start === before.start, 'dragging +60 px grows audioOut; the picture duration is unchanged', after)
    check(after.audioIn === 0, 'the J (start) side is untouched', after)
    for (const t of THEMES) {
      await setTheme(app, t)
      await app.shot(path.join(shotsDir, `ce-jl-drag-${t.name}-1366x768.png`))
    }
    await app.ev(`window.__mmTrim.undo(); await new Promise((r) => setTimeout(r, 300)); return true`)
    const undone = await second(app)
    check(same(undone, before), 'one undo restores the clip (the whole drag is one step)', undone)
  }
  io.close()
} catch (err) {
  failed++
  log(false, 'TL-jl-drag', String(err?.stack ?? err))
}
await app.stop()
process.exit(failed ? 1 : 0)
