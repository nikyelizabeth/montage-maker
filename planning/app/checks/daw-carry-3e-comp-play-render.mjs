// check: oneoff owner=daw-carry-3e-comp-play-render retire-after=never
// DAW-CARRY-3e in-app check: a comped track plays and renders its comp. New music project + one 4 s audio clip, saved; the file gets
// one take lane with two takes (tk1 0..1 s, tk2 1..2 s of the same source, as a recording would store them); the app reopens it,
// "Use" picks tk2 (comp = 1..2 s), Play moves the playhead, File > Export > Mix as WAV renders it (MM_TEST_SAVE_WAV). The WAV must
// be silent outside 1..2 s (the track's own 4 s clip is not played) and audible inside. Screenshot of the take lanes panel.
// Env CARRY3E_PROTECTED=1 is reserved; this check runs the unprotected path.
// Run via planning/hw.ps1 check planning/app/checks/daw-carry-3e-comp-play-render.mjs after `npm run build`.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync, mkdtempSync, readFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import os from 'node:os'
import path from 'node:path'

const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-carry3e-'))
mkdirSync(scratch, { recursive: true })
const wav = path.join(scratch, 'tone.wav')
const file = path.join(scratch, 'carry3e.montage.json')
const outWav = path.join(scratch, 'Comp mix.wav')
{
  const sr = 48000
  const frames = sr * 4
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
const app = await startFresh({ port: 9395, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVEAS_PATH: file, MM_TEST_SAVE_WAV: outWav, MM_TEST_WINDOW_SIZE: '1920x1080' } })
const click = (sel, ms = 600) => app.ev(`
  const deadline = Date.now() + 8000
  while (!document.querySelector(${JSON.stringify(sel)}) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200))
  const el = document.querySelector(${JSON.stringify(sel)})
  if (!el) throw new Error('missing ' + ${JSON.stringify(sel)})
  el.click(); await new Promise((r) => setTimeout(r, ${ms})); return true`)
const keyOn = (sel, k, extra = '', ms = 700) => app.ev(`
  const el = document.querySelector(${JSON.stringify(sel)})
  if (!el) throw new Error('no focus target for key ' + ${JSON.stringify(k)})
  el.focus()
  el.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true, cancelable: true, ${extra} }))
  await new Promise((r) => setTimeout(r, ${ms})); return true`)
const text = (sel) => app.ev(`return document.querySelector(${JSON.stringify(sel)})?.textContent ?? null`)
try {
  await wait(1500)
  await click('[data-hub="new-music"]', 800)
  await click('[data-testid="nm-create"]', 2500)
  await click('[data-testid="music-add-audio"]', 3500)
  await keyOn('[data-testid="arrangement"]', 's', 'ctrlKey: true, code: "KeyS"', 1500)
  out.savedFile = existsSync(file)
  const doc = JSON.parse(readFileSync(file, 'utf8'))
  const m = doc.music
  const sr = m.sampleRate
  m.takes = [
    { id: 'tk1', sourceId: m.sources[0].id, sourceStart: 0, start: 0, length: sr },
    { id: 'tk2', sourceId: m.sources[0].id, sourceStart: sr, start: sr, length: sr }
  ]
  m.takeLanes = [{ id: 'lane1', trackId: m.tracks[0].id, takeIds: ['tk1', 'tk2'] }]
  writeFileSync(file, JSON.stringify(doc, null, 2))
  await app.open(file, { music: true })
  await wait(1500)
  out.noteBeforeComp = await text('[data-testid="comp-playback-note"]')
  await click('[data-testid="take-tk2"] button', 700)
  out.noteAfterPick = await text('[data-testid="comp-playback-note"]')
  out.summary = await text('[data-testid^="comp-summary-"]')
  // locate to the comp (1 s), play, and the playhead must move
  await app.ev(`const r = document.querySelector('[data-testid="transport-ruler"]').getBoundingClientRect(); const init = { bubbles: true, clientX: r.left + r.width * (1 / 60) + 1, clientY: r.top + r.height / 2, button: 0 }; for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) document.querySelector('[data-testid="transport-ruler"]').dispatchEvent(t.startsWith('pointer') ? new PointerEvent(t, { ...init, isPrimary: true, pointerId: 1 }) : new MouseEvent(t, init)); await new Promise((r) => setTimeout(r, 400)); return true`)
  out.timeBeforePlay = await text('[data-testid="transport-time"]')
  await click('[data-testid="transport-play"]', 700)
  out.timeDuringPlay = await text('[data-testid="transport-time"]')
  await wait(500)
  out.timeLater = await text('[data-testid="transport-time"]')
  out.transportError = await text('[data-testid="transport-error"]')
  await click('[data-testid="transport-stop"]', 500)
  await app.ev(`document.querySelector('[data-testid="take-lanes"]')?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.shot(path.join(shotsDir, 'daw-carry-3e-comp.png'))
  // save, then render through File > Export > Mix as WAV
  await keyOn('[data-testid="arrangement"]', 's', 'ctrlKey: true, code: "KeyS"', 1500)
  await app.ev(`const b = [...document.querySelectorAll('button, [role="menuitem"]')].find((e) => (e.textContent || '').trim() === 'File'); b.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => e.getAttribute('role') === 'menuitem' && (e.textContent || '').trim().startsWith('Export') && (e.textContent || '').includes('▸')); b.click(); b.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => (e.textContent || '').trim().startsWith('Mix as WAV')); b.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  out.renderRefusal = await text('[data-testid="render-feature-notice"]')
  await click('[data-testid="render-start"]', 6000)
  out.jobs = await app.ev(`const j = await window.api.jobs.list(); return j.filter((x) => x.type === 'audio-render').map((x) => ({ status: x.status, error: x.error ?? null }))`)
  out.wavExists = existsSync(outWav)
  if (out.wavExists) {
    const b = readFileSync(outWav)
    out.sha256 = createHash('sha256').update(b).digest('hex')
    const channels = b.readUInt16LE(22), bits = b.readUInt16LE(34), bytes = bits / 8
    const dataAt = 44
    const frames = (b.length - dataAt) / (channels * bytes)
    const peak = (from, to) => {
      let p = 0
      for (let i = Math.floor(from * sr); i < Math.min(frames, Math.floor(to * sr)); i++) for (let c = 0; c < channels; c++) p = Math.max(p, Math.abs(b.readIntLE(dataAt + (i * channels + c) * bytes, bytes)))
      return p / 2 ** (bits - 1)
    }
    out.wav = { channels, bits, frames, seconds: frames / sr, peak0to1: peak(0, 0.98), peak1to2: peak(1.02, 1.98), peak2to4: peak(2.02, 4) }
  }
} catch (e) {
  out.error = String(e)
  out.url = await app.ev(`return location.hash + ' ' + document.title`).catch((x) => String(x))
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
