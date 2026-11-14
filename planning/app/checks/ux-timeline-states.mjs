// check: oneoff owner=ux-timeline-states retire-after=never
// UX-timeline-states-real: six timeline states in the seeded Music project (section markers, audio clip) with REAL mouse input (CDP Input.dispatchMouseEvent).
// PNG: planning/app/shots/ux-tl-real-<state>.png
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-timeline-states.mjs
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')

const wavDir = path.join(os.tmpdir(), 'mm-ux-tl-states')
mkdirSync(wavDir, { recursive: true })
const wav = path.join(wavDir, 'tone.wav')
{
  const sr = 48000, frames = sr * 12
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / sr) * (0.15 + 0.6 * Math.abs(Math.sin((i / frames) * Math.PI * 4))) * 32767)
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}
const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 400)}`) }
const app = await startFresh({ port: 9374, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: '1440x900' } })
try {
  const file = app.path('states.montage.json')
  const proj = JSON.parse(readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
  proj.music = starterMusicSection({})
  proj.music.markers = [{ id: 'mk1', sample: 0, name: 'Intro' }, { id: 'mk2', sample: 192000, name: 'Verse' }, { id: 'mk3', sample: 384000, name: 'Chorus' }]
  writeFileSync(file, JSON.stringify(proj))
  await app.open(file, { music: true })
  await wait(2500)
  await app.ev(`const b = document.querySelector('[data-studio="music"]'); if (b) { b.click(); return 'switch' } const t = [...document.querySelectorAll('button')].find((x) => /^Video\\s*▾?$/.test(x.textContent.trim())); if (t) { t.click(); await new Promise((r) => setTimeout(r, 300)); [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^Music Studio/.test(x.textContent.trim()))?.click(); return 'menu' } return 'none'`)
  await wait(2500)
  const added = await app.ev(`const w = (ms) => new Promise((r) => setTimeout(r, ms)); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true })); await w(600); const inp = document.querySelector('[role="dialog"] input, input[type="search"], input[role="combobox"]'); if (!inp) return 'no-palette'; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(inp, 'Add audio'); inp.dispatchEvent(new Event('input', { bubbles: true })); await w(600); const it = [...document.querySelectorAll('[role="option"], [role="dialog"] button, [role="dialog"] li')].find((x) => /Add audio/i.test(x.textContent)); if (!it) return 'no-result'; it.click(); await w(3500); return 'ok'`)
  const seeded = await app.ev(`return { clips: document.querySelectorAll('[data-testid="music-clip"]').length, sections: document.querySelectorAll('[data-testid="arr-section"]').length, pins: document.querySelectorAll('[data-testid="arr-marker-pin"]').length }`)
  rec('seeded music project has clip and marker pins', added === 'ok' && seeded.clips > 0 && seeded.pins === 3, { added, ...seeded })

  const target = (await app.targets())[0]
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  let id = 0
  const pend = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); pend.get(m.id)?.(m) }
  await new Promise((r) => (ws.onopen = r))
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })
  if (process.env.MM_TEST_WINDOW_MODE === 'foreground') await send('Page.bringToFront')
  const mouse = (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1, ...extra })
  const shot = async (name) => { await wait(350); const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true }); const f = path.join(shotsDir, `ux-tl-real-${name}.png`); mkdirSync(shotsDir, { recursive: true }); writeFileSync(f, Buffer.from(s.result.data, 'base64')); return f }
  const rect = (sel) => app.ev(`const e = document.querySelector('${sel}'); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }`)
  const count = (sel) => app.ev(`return document.querySelectorAll('${sel}').length`)
  const ruler = await rect('[data-testid="arr-ruler"]')
  const clip = await rect('[data-testid="music-clip"]')
  const ry = ruler.y + ruler.h / 2

  // 1 idle
  await mouse('mouseMoved', 5, 5)
  await shot('idle')
  // 2 hover scrub line over the lanes
  await mouse('mouseMoved', clip.x + clip.w + 120, clip.y + clip.h / 2)
  await wait(200)
  const hov = await count('[data-testid="arr-hover"]')
  await shot('hover')
  rec('hover scrub line shown over lanes', hov === 1, { hov })
  // 3 playhead drag held mid-drag (bubble)
  await mouse('mouseMoved', ruler.x + 200, ry)
  await mouse('mousePressed', ruler.x + 200, ry)
  for (const dx of [230, 260, 290]) await mouse('mouseMoved', ruler.x + dx, ry, { buttons: 1 })
  await wait(200)
  const bub = await app.ev(`return document.querySelector('.ph-bubble')?.textContent ?? null`)
  await shot('dragging')
  await mouse('mouseReleased', ruler.x + 290, ry)
  rec('playhead drag shows bubble', !!bub, { bub })
  // 4 loop / in-out / markers: shift-drag on the ruler
  const mods = { modifiers: 8 }
  await mouse('mouseMoved', ruler.x + 330, ry, mods)
  await mouse('mousePressed', ruler.x + 330, ry, mods)
  for (const dx of [380, 440, 520]) await mouse('mouseMoved', ruler.x + dx, ry, { ...mods, buttons: 1 })
  await mouse('mouseReleased', ruler.x + 520, ry, mods)
  await wait(300)
  await mouse('mouseMoved', 5, 5)
  const lp = await app.ev(`return { loop: document.querySelector('[data-testid="arr-loop"]')?.textContent ?? null, flags: document.querySelectorAll('[data-testid^="arr-flag-"]').length, pins: document.querySelectorAll('[data-testid="arr-marker-pin"]').length }`)
  await shot('loop-markers')
  rec('loop band, In/Out flags and marker pins', !!lp.loop && lp.flags === 2 && lp.pins === 3, lp)
  // 5 selected clip + trim handles + hover line
  await mouse('mouseMoved', clip.x + clip.w / 2, clip.y + clip.h / 2)
  await mouse('mousePressed', clip.x + clip.w / 2, clip.y + clip.h / 2)
  await mouse('mouseReleased', clip.x + clip.w / 2, clip.y + clip.h / 2)
  await mouse('mouseMoved', clip.x + clip.w + 60, clip.y + clip.h / 2)
  await wait(250)
  const sel = await app.ev(`return { selected: document.querySelectorAll('.arr-clip.selected').length, trims: document.querySelectorAll('.tl-trim').length }`)
  await shot('selected')
  rec('selected clip with trim handles', sel.selected === 1 && sel.trims === 2, sel)
  // trim bubble held mid-drag on the right edge
  const edge = clip.x + clip.w - 2
  const cy = clip.y + clip.h / 2
  await mouse('mouseMoved', edge, cy)
  await mouse('mousePressed', edge, cy)
  for (const dx of [-15, -30, -45]) await mouse('mouseMoved', edge + dx, cy, { buttons: 1 })
  await wait(200)
  const tb = await app.ev(`return document.querySelector('.tl-trim-bubble')?.textContent ?? null`)
  await shot('trimming')
  await mouse('mouseReleased', edge - 45, cy)
  rec('trim bubble while trimming', !!tb, { tb })
  // 6 overview
  await mouse('mouseMoved', 5, 5)
  await app.ev(`document.querySelector('[data-testid="arr-overview-toggle"]')?.click()`)
  await shot('overview')
  rec('overview shot', true, {})
  ws.close()
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
}
await app.stop()
writeFileSync(path.join(shotsDir, 'ux-tl-real-results.json'), JSON.stringify(results, null, 1))
console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(0)
