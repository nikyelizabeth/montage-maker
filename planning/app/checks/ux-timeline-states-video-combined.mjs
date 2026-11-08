// UX-timeline-states-video-combined: shared timeline elements (marker pins, trim grips, music loop band + In/Out flags) on the Video and Combined timelines, REAL mouse input (CDP).
// PNG: planning/app/shots/ux-tl-vc-<state>.png
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-timeline-states-video-combined.mjs
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 400)}`) }
const app = await startFresh({ port: 9376, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1440x900' } })
try {
  const file = app.path('vc.montage.json')
  const proj = JSON.parse(readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
  proj.music = starterMusicSection({})
  writeFileSync(file, JSON.stringify(proj))
  await app.open(file, { music: true })
  await wait(2500)
  await app.ev(`[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced')?.click(); await new Promise((r) => setTimeout(r, 1500)); return 1`)
  const target = (await app.targets())[0]
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  let id = 0
  const pend = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); pend.get(m.id)?.(m) }
  await new Promise((r) => (ws.onopen = r))
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })
  await send('Page.bringToFront')
  const mouse = (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1, ...extra })
  const shot = async (name) => { await wait(350); const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true }); mkdirSync(shotsDir, { recursive: true }); writeFileSync(path.join(shotsDir, `ux-tl-vc-${name}.png`), Buffer.from(s.result.data, 'base64')) }
  const rect = (sel) => app.ev(`const e = document.querySelector('${sel}'); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }`)
  const count = (sel) => app.ev(`return document.querySelectorAll('${sel}').length`)

  // pick a clip on the timeline canvas: click inside the first row, to the right of the label column
  const selectClip = async () => {
    const sc = await rect('.tl-scroll')
    const lab = await app.ev(`return parseFloat(getComputedStyle(document.querySelector('[data-testid="timeline-states-layer"]')).left)`)
    for (const dy of [38, 60, 110]) {
      const y = sc.y + dy
      if (y > sc.y + sc.h - 4) continue
      for (const dx of [lab + 80, lab + 200, lab + 320]) {
        await mouse('mouseMoved', sc.x + dx, y); await mouse('mousePressed', sc.x + dx, y); await mouse('mouseReleased', sc.x + dx, y)
        await wait(300)
        if ((await count('[data-testid="timeline-trim-start"]')) > 0) return true
      }
    }
    return false
  }

  // set the music loop in Music Studio (shift-drag on its ruler); the loop store is shared, so Video/Combined show it too
  const toStudio = (name) => app.ev(`let b = document.querySelector('[data-studio="${name}"]'); if (!b) { const t = [...document.querySelectorAll('button')].find((x) => /^(Video|Music|Combined)\\s*▾?$/.test(x.textContent.trim()) && /switch Studio/i.test(x.getAttribute('aria-label') || '')); if (t) { t.click(); await new Promise((r) => setTimeout(r, 300)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^${name}/i.test(x.textContent.trim())) } } if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 1500)); return true`)
  const toMusic = await toStudio('music')
  const ruler = await rect('[data-testid="arr-ruler"]')
  if (ruler) {
    const ry = ruler.y + ruler.h / 2
    const mods = { modifiers: 8 }
    await mouse('mouseMoved', ruler.x + 20, ry, mods)
    await mouse('mousePressed', ruler.x + 20, ry, mods)
    for (const dx of [50, 80, 110]) await mouse('mouseMoved', ruler.x + dx, ry, { ...mods, buttons: 1 })
    await mouse('mouseReleased', ruler.x + 110, ry, mods)
    await wait(300)
  }
  rec('music loop set in Music Studio', toMusic === true && !!(await count('[data-testid="arr-loop"]')), { toMusic, ruler: !!ruler })
  await toStudio('video')
  await wait(1000)
  // three markers: click the ruler to place the playhead, press M (the timeline's own Add marker key)
  {
    const sc = await rect('.tl-scroll')
    const lab = await app.ev(`return parseFloat(getComputedStyle(document.querySelector('[data-testid="timeline-states-layer"]')).left)`)
    for (const dx of [lab + 120, lab + 300, lab + 480]) {
      await mouse('mouseMoved', sc.x + dx, sc.y + 8); await mouse('mousePressed', sc.x + dx, sc.y + 8); await mouse('mouseReleased', sc.x + dx, sc.y + 8)
      await wait(250)
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'm', code: 'KeyM', text: 'm', windowsVirtualKeyCode: 77 })
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'm', code: 'KeyM', windowsVirtualKeyCode: 77 })
      await wait(250)
    }
  }
  // Video
  const okSel = await selectClip()
  await mouse('mouseMoved', 5, 5)
  const v = await app.ev(`return { pins: document.querySelectorAll('[data-testid="timeline-marker-pin"]').length, trims: document.querySelectorAll('[data-testid^="timeline-trim-"]').length, loop: document.querySelectorAll('[data-testid="timeline-loop"]').length, flags: document.querySelectorAll('[data-testid^="timeline-flag-"]').length }`)
  await shot('video')
  rec('Video: marker pins, loop band, In/Out flags, trim grips on the selected clip', okSel && v.pins === 3 && v.trims >= 2 && v.loop === 1 && v.flags === 2, v)

  // Combined
  const sw = await app.ev(`let b = document.querySelector('[data-studio="combined"]'); if (!b) { const t = [...document.querySelectorAll('button')].find((x) => /^(Video|Music|Combined)\\s*▾?$/.test(x.textContent.trim()) && /switch Studio/i.test(x.getAttribute('aria-label') || '')); if (t) { t.click(); await new Promise((r) => setTimeout(r, 300)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^Combined/.test(x.textContent.trim())) } } if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 1200)); [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced')?.click(); await new Promise((r) => setTimeout(r, 1500)); return true`)
  rec('switched to Combined', sw === true, { sw })
  const okSel2 = await selectClip()
  await mouse('mouseMoved', 5, 5)
  const c = await app.ev(`return { pins: document.querySelectorAll('[data-testid="timeline-marker-pin"]').length, trims: document.querySelectorAll('[data-testid^="timeline-trim-"]').length, loop: document.querySelectorAll('[data-testid="timeline-loop"]').length, flags: document.querySelectorAll('[data-testid^="timeline-flag-"]').length, musicPins: document.querySelectorAll('[data-testid="arr-marker-pin"]').length }`)
  await shot('combined')
  rec('Combined: pins, loop band, In/Out flags, selected clip grips', okSel2 && c.pins === 3 && c.loop === 1 && c.flags === 2 && c.trims >= 2, c)
  ws.close()
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
}
await app.stop()
writeFileSync(path.join(shotsDir, 'ux-tl-vc-results.json'), JSON.stringify(results, null, 1))
console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(0)
