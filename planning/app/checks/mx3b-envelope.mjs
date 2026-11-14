// check: oneoff owner=mx3b-envelope retire-after=never
// MX-3b in-app check: Alt+click on an audio clip creates a gain envelope (line + 2 points), the Inspector shows
// "Gain envelope" with Remove, Remove clears it, Undo (Ctrl+Z) brings it back. Screenshot: planning/app/shots/mx3b-envelope.png.
// Run via planning/hw.ps1 check planning/app/checks/mx3b-envelope.mjs after `npm run build`.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-mx3b')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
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
const app = await startFresh({ port: 9392, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: '1920x1080' } })
const click = (sel, ms = 600) => app.ev(`
  const deadline = Date.now() + 8000
  while (!document.querySelector(${JSON.stringify(sel)}) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200))
  const el = document.querySelector(${JSON.stringify(sel)})
  if (!el) throw new Error('missing ' + ${JSON.stringify(sel)})
  el.click(); await new Promise((r) => setTimeout(r, ${ms})); return true`)
const key = (k, extra = '', ms = 700) => app.ev(`
  const t = document.activeElement ?? document.body
  t.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true, cancelable: true, ${extra} }))
  await new Promise((r) => setTimeout(r, ${ms})); return true`)
const envPoints = () => app.ev(`return document.querySelector('[data-testid="clip-envelope"]')?.dataset.points ?? null`)
try {
  await wait(1500)
  await click('[data-hub="new-music"]', 800)
  await click('[data-testid="nm-create"]', 2500)
  await app.ev(`
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Add audio'))
    if (!b) throw new Error('no Add audio button')
    b.click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  out.pointsBefore = await envPoints()
  // select the clip, then Alt+pointerdown on its waveform at mid height
  await app.ev(`
    const el = document.querySelector('[data-testid="music-clip"]')
    const r = el.getBoundingClientRect()
    const init = { bubbles: true, cancelable: true, button: 0, clientX: r.left + 20, clientY: r.top + 10 }
    for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el.dispatchEvent(t.startsWith('pointer') ? new PointerEvent(t, { ...init, isPrimary: true, pointerId: 1 }) : new MouseEvent(t, init))
    await new Promise((r) => setTimeout(r, 500)); return true`)
  await app.ev(`
    const w = document.querySelector('[data-testid="clip-wave"]')
    const r = w.getBoundingClientRect()
    w.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, altKey: true, isPrimary: true, pointerId: 2, clientX: r.left + r.width / 2, clientY: r.top + r.height * 0.4 }))
    w.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, button: 0, altKey: true, isPrimary: true, pointerId: 2, clientX: r.left + r.width / 2, clientY: r.top + r.height * 0.4 }))
    await new Promise((r) => setTimeout(r, 800)); return true`)
  out.pointsAfterAltClick = await envPoints()
  await click('[data-testid="lower-tab-clip"]', 700)
  await app.ev(`
    const s = [...document.querySelectorAll('[data-testid="music-inspector"] button')].find((b) => b.textContent.trim() === 'Clip')
    if (s) { s.click(); await new Promise((r) => setTimeout(r, 500)) }
    return !!s`)
  out.inspectorSection = await app.ev(`return document.querySelector('[data-testid="insp-clip-envelope"]')?.innerText ?? null`)
  await app.shot(path.join(shotsDir, 'mx3b-envelope.png'))
  await click('[data-testid="insp-clip-envelope-remove"]', 800)
  out.pointsAfterRemove = await envPoints()
  out.sectionAfterRemove = await app.ev(`return !!document.querySelector('[data-testid="insp-clip-envelope"]')`)
  await key('z', 'ctrlKey: true, code: "KeyZ"', 900)
  out.pointsAfterUndo = await envPoints()
} catch (e) {
  out.error = String(e)
  out.testids = await app.ev(`return [...new Set([...document.querySelectorAll('[data-testid]')].map((e) => e.dataset.testid))].slice(0, 80)`).catch((x) => String(x))
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
