// check: oneoff owner=daw-carry-3b1b-fields retire-after=never
// DAW-CARRY-3b1b in-app check: at 1920x1080, a music project with one audio clip selected shows the Clip fields (Start, Source offset,
// Clip gain, Fade in, Fade out) and the Split / Duplicate buttons inside the window WITHOUT any scrolling.
// Run via planning/hw.ps1 check planning/app/checks/daw-carry-3b1b-fields.mjs after `npm run build`.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdtempSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-carry3b1b-'))
const wav = path.join(scratch, 'tone.wav')
{
  const sr = 48000
  const frames = sr * 6
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const v = Math.round(Math.sin((2 * Math.PI * 330 * i) / sr) * 0.5 * 32767)
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const out = {}
const app = await startFresh({ port: 9394, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: '1920x1080' } })
const click = (sel, ms = 600) => app.ev(`
  const deadline = Date.now() + 8000
  while (!document.querySelector(${JSON.stringify(sel)}) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200))
  const el = document.querySelector(${JSON.stringify(sel)})
  if (!el) throw new Error('missing ' + ${JSON.stringify(sel)})
  el.click(); await new Promise((r) => setTimeout(r, ${ms})); return true`)
try {
  await wait(1500)
  await click('[data-hub="new-music"]', 800)
  await click('[data-testid="nm-create"]', 2500)
  await click('[data-testid="music-add-audio"]', 3500)
  await app.ev(`
    const el = document.querySelector('[data-testid="music-clip"]')
    const r = el.getBoundingClientRect()
    const init = { bubbles: true, cancelable: true, button: 0, clientX: r.left + 20, clientY: r.top + 10 }
    for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el.dispatchEvent(t.startsWith('pointer') ? new PointerEvent(t, { ...init, isPrimary: true, pointerId: 1 }) : new MouseEvent(t, init))
    await new Promise((r) => setTimeout(r, 600)); return true`)
  // open the Clip editor tab (no scrolling afterwards)
  await click('[data-testid="lower-tab-clip"]', 700)
  await app.ev(`
    const s = [...document.querySelectorAll('[data-testid="music-inspector"] button')].find((b) => b.textContent.trim() === 'Clip')
    if (s) { s.click(); await new Promise((r) => setTimeout(r, 500)) }
    return !!s`)
  out.boxes = await app.ev(`
    const ids = ['insp-clip-start', 'insp-clip-slip', 'insp-clip-gain', 'insp-clip-fade-in', 'insp-clip-fade-out', 'insp-clip-split', 'insp-clip-duplicate']
    const res = {}
    for (const id of ids) {
      const el = document.querySelector('[data-testid="' + id + '"]')
      if (!el) { res[id] = null; continue }
      const r = el.getBoundingClientRect()
      res[id] = { top: Math.round(r.top), bottom: Math.round(r.bottom), inside: r.top >= 0 && r.bottom <= window.innerHeight && r.height > 0 }
    }
    res.innerHeight = window.innerHeight
    return res`)
  out.allInside = Object.entries(out.boxes).every(([k, v]) => k === 'innerHeight' || (v && v.inside))
  await app.shot(path.join(shotsDir, 'daw-carry-3b1b-fields.png'))
} catch (e) {
  out.error = String(e)
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
