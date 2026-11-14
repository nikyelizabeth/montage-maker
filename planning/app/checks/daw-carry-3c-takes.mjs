// check: oneoff owner=daw-carry-3c-takes retire-after=never
// DAW-CARRY-3c in-app check (take lanes and comping): new music project + one audio clip, saved to a file. The file is then given
// one take lane with two takes (recording a real take needs a device, so the saved music section is seeded the same way a recording
// would store it). The app reopens the file, "Use" picks take 2, Ctrl+S saves, the app reopens again and the comp must still be
// there; the label "Comp playback not available yet" must be shown. Screenshot after the second reopen.
// Run via planning/hw.ps1 check planning/app/checks/daw-carry-3c-takes.mjs after `npm run build`.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync, mkdtempSync, readFileSync, existsSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-carry3c-'))
mkdirSync(scratch, { recursive: true })
const wav = path.join(scratch, 'tone.wav')
const file = path.join(scratch, 'carry3c.montage.json')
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
const app = await startFresh({ port: 9394, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVEAS_PATH: file, MM_TEST_WINDOW_SIZE: '1920x1080' } })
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
const music = () => JSON.parse(readFileSync(file, 'utf8')).music
try {
  await wait(1500)
  await click('[data-hub="new-music"]', 800)
  await click('[data-testid="nm-create"]', 2500)
  await click('[data-testid="music-add-audio"]', 3500)
  await keyOn('[data-testid="arrangement"]', 's', 'ctrlKey: true, code: "KeyS"', 1500)
  out.savedFile = existsSync(file)
  // seed one take lane with two takes of the clip's source on the first track
  const doc = JSON.parse(readFileSync(file, 'utf8'))
  const m = doc.music
  const sr = m.sampleRate
  const srcId = m.sources[0].id
  const trackId = m.tracks[0].id
  m.takes = [
    { id: 'tk1', sourceId: srcId, sourceStart: 0, start: 0, length: sr * 2 },
    { id: 'tk2', sourceId: srcId, sourceStart: 0, start: 0, length: sr * 2 }
  ]
  m.takeLanes = [{ id: 'lane1', trackId, takeIds: ['tk1', 'tk2'] }]
  writeFileSync(file, JSON.stringify(doc, null, 2))
  await app.open(file, { music: true })
  await wait(1500)
  out.panelShown = await app.ev(`return !!document.querySelector('[data-testid="take-lanes"]')`)
  out.playbackLabel = await app.ev(`return document.querySelector('[data-testid="comp-playback-gate"]')?.textContent ?? null`)
  out.staleNoticeText = await app.ev(`return document.querySelector('[data-testid="music-takes-notice"]')?.textContent ?? null`)
  await click('[data-testid="take-tk2"] button', 700)
  out.summaryAfterPick = await app.ev(`return document.querySelector('[data-testid^="comp-summary-"]')?.textContent ?? null`)
  await keyOn('[data-testid="arrangement"]', 's', 'ctrlKey: true, code: "KeyS"', 1500)
  out.savedComps = (music().comps ?? []).length
  await app.open(file, { music: true })
  await wait(1500)
  out.summaryAfterReopen = await app.ev(`return document.querySelector('[data-testid^="comp-summary-"]')?.textContent ?? null`)
  out.usedAfterReopen = await app.ev(`return document.querySelector('[data-testid="take-tk2"]')?.getAttribute('data-used') ?? null`)
  out.playbackLabelAfterReopen = await app.ev(`return document.querySelector('[data-testid="comp-playback-gate"]')?.textContent ?? null`)
  await app.ev(`document.querySelector('[data-testid="take-lanes"]')?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.shot(path.join(shotsDir, 'daw-carry-3c-takes.png'))
} catch (e) {
  out.error = String(e)
  out.url = await app.ev(`return location.hash + ' ' + document.title`).catch((x) => String(x))
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
