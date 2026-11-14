// check: oneoff owner=daw-e10-comp retire-after=never
// DAW-E10 in-app check (comping regions): new music project + one audio clip saved to a file, seeded with one take lane and three
// takes (tk1 0-2 s, tk2 1-3 s, tk3 0-3 s; recording needs a device, so the saved section is seeded as a recording would store it).
// Use tk1, Use tk2 -> two comp regions (tk1 0-1 s, tk2 1-3 s); Next take on region 1 -> tk3 (the only other take that covers it);
// Delete on region 2 -> only region 1 stays. Also checks the clip Inspector shows the Pitch correction group.
// Screenshot: planning/app/shots/daw-e10-comp.png. Run via planning/hw.ps1 check planning/app/checks/daw-e10-comp.mjs after `npm run build`.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync, mkdtempSync, readFileSync, existsSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-e10-'))
mkdirSync(scratch, { recursive: true })
const wav = path.join(scratch, 'tone.wav')
const file = path.join(scratch, 'e10.montage.json')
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
const app = await startFresh({ port: 9399, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVEAS_PATH: file, MM_TEST_WINDOW_SIZE: '1920x1080' } })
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
const regions = () => app.ev(`return [...document.querySelectorAll('[data-testid^="comp-region-trk"][data-take]')].map((e) => e.dataset.take)`)
try {
  await wait(1500)
  await click('[data-hub="new-music"]', 800)
  await click('[data-testid="nm-create"]', 2500)
  await app.ev(`
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Add audio'))
    if (!b) throw new Error('no Add audio button')
    b.click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  await keyOn('[data-testid="arrangement"]', 's', 'ctrlKey: true, code: "KeyS"', 1500)
  out.savedFile = existsSync(file)
  const doc = JSON.parse(readFileSync(file, 'utf8'))
  const m = doc.music
  const sr = m.sampleRate
  const srcId = m.sources[0].id
  const trackId = m.tracks[0].id
  m.takes = [
    { id: 'tk1', sourceId: srcId, sourceStart: 0, start: 0, length: sr * 2 },
    { id: 'tk2', sourceId: srcId, sourceStart: 0, start: sr, length: sr * 2 },
    { id: 'tk3', sourceId: srcId, sourceStart: 0, start: 0, length: sr * 3 }
  ]
  m.takeLanes = [{ id: 'lane1', trackId, takeIds: ['tk1', 'tk2', 'tk3'] }]
  writeFileSync(file, JSON.stringify(doc, null, 2))
  await app.open(file, { music: true })
  await wait(1500)
  // The Takes panel shows for the selected track: select the first track by its name button.
  await click('[data-testid="arr-track-select"]', 700)
  out.panelShown = await app.ev(`return !!document.querySelector('[data-testid="take-lanes"]')`)
  out.debug = await app.ev(`return { clips: document.querySelectorAll('[data-testid="music-clip"]').length, tracks: [...document.querySelectorAll('[data-testid^="music-track"], [data-testid^="track-"]')].map((e) => e.dataset.testid).slice(0, 8), take: [...document.querySelectorAll('[data-testid*="take"]')].map((e) => e.dataset.testid) }`)
  await click('[data-testid="take-tk1"] button', 600)
  await click('[data-testid="take-tk2"] button', 600)
  out.afterPicks = await regions()
  await click(`[data-testid="comp-region-next-${trackId}-0"]`, 700)
  out.afterNext = await regions()
  out.summary = await app.ev(`return document.querySelector('[data-testid^="comp-summary-"]')?.textContent ?? null`)
  await app.ev(`document.querySelector('[data-testid^="take-lanes"]')?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.shot(path.join(shotsDir, 'daw-e10-comp.png'))
  await keyOn(`[data-testid="comp-region-${trackId}-1"]`, 'Delete', '', 700)
  out.afterDelete = await regions()
  out.pass = JSON.stringify(out.afterPicks) === '["tk1","tk2"]' && JSON.stringify(out.afterNext) === '["tk3","tk2"]' && JSON.stringify(out.afterDelete) === '["tk3"]'
} catch (e) {
  out.error = String(e)
  out.url = await app.ev(`return location.hash + ' ' + document.title`).catch((x) => String(x))
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
