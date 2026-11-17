// check: oneoff owner=r12b-loop-record-polish retire-after=never
// R12b-loop-record-polish in-app check: comping a part of a take with "Use picks" (Whole take / Loop range / Punch range) and
// undo/redo of comp edits. New music project + one audio clip saved to a file, seeded as two loop passes would store them (lane1:
// tk1, tk2 both 0-3 s; recording itself needs a device and is covered by test/loopRecordTakes.test.ts) and a punch range 1-2 s.
// Use tk1 (whole) -> [tk1 0-3]; Use picks = Punch range, Use tk2 -> [tk1 0-1, tk2 1-2, tk1 2-3]; Ctrl Z -> [tk1]; Ctrl Z -> no comp;
// Ctrl Y -> [tk1]. Shots mirage/light/hc 1366x768 after the punch-range pick.
// Run via planning/hw.ps1 check planning/app/checks/r12b-loop-record-polish.mjs after `npm run build`.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdtempSync, readFileSync, existsSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-r12b-lrp-'))
const wav = path.join(scratch, 'tone.wav')
const file = path.join(scratch, 'lrp.montage.json')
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
const THEMES = [{ id: 'mirage', skin: 'mirage' }, { id: 'light', skin: 'light' }, { id: 'hc', skin: 'mirage', contrast: true }]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`

const out = {}
const app = await startFresh({ port: 9417, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVEAS_PATH: file, MM_TEST_WINDOW_SIZE: '1366x768' } })
const click = (sel, ms = 600) => app.ev(`
  const deadline = Date.now() + 8000
  while (!document.querySelector(${JSON.stringify(sel)}) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200))
  const el = document.querySelector(${JSON.stringify(sel)})
  if (!el) throw new Error('missing ' + ${JSON.stringify(sel)})
  if (el.disabled) throw new Error('disabled ' + ${JSON.stringify(sel)})
  el.click(); await new Promise((r) => setTimeout(r, ${ms})); return true`)
const key = (k, code, extra) => app.ev(`
  document.activeElement?.blur?.()
  window.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, code: ${JSON.stringify(code)}, ctrlKey: true, bubbles: true, cancelable: true, ${extra ?? ''} }))
  await new Promise((r) => setTimeout(r, 800)); return true`)
const regions = () => app.ev(`return [...document.querySelectorAll('[data-testid^="comp-region-trk"][data-take], [data-testid^="comp-region-"][data-take]')].map((e) => e.dataset.take + ' ' + (e.querySelector('.take-region-label')?.textContent.split('·').pop().trim() ?? ''))`)
try {
  await wait(1500)
  await click('[data-hub="new-music"]', 800)
  await click('[data-testid="nm-create"]', 2500)
  await app.ev(`
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Add audio'))
    if (!b) throw new Error('no Add audio button')
    b.click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  await app.ev(`
    const el = document.querySelector('[data-testid="arrangement"]'); el.focus()
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 's', code: 'KeyS', ctrlKey: true, bubbles: true, cancelable: true }))
    await new Promise((r) => setTimeout(r, 1500)); return true`)
  out.savedFile = existsSync(file)
  const doc = JSON.parse(readFileSync(file, 'utf8'))
  const m = doc.music
  const sr = m.sampleRate
  const srcId = m.sources[0].id
  const trackId = m.tracks[0].id
  out.trackId = trackId
  m.takes = [
    { id: 'tk1', sourceId: srcId, sourceStart: 0, start: 0, length: sr * 3 },
    { id: 'tk2', sourceId: srcId, sourceStart: 0, start: 0, length: sr * 3 }
  ]
  m.takeLanes = [{ id: 'lane1', trackId, takeIds: ['tk1', 'tk2'] }]
  m.punch = { start: sr, end: sr * 2, enabled: false }
  writeFileSync(file, JSON.stringify(doc, null, 2))
  await app.open(file, { music: true })
  await wait(1500)
  await click('[data-testid="arr-track-select"]', 700)
  out.panelShown = await app.ev(`return !!document.querySelector('[data-testid="take-lanes"]')`)
  const sel = `[data-testid="comp-pick-range-${trackId}"]`
  out.rangeOptions = await app.ev(`const s = document.querySelector(${JSON.stringify(sel)}); return s ? [...s.options].map((o) => o.textContent + (o.disabled ? ' (disabled)' : '')) : null`)
  await click('[data-testid="take-use-tk1"]', 700)
  out.afterWhole = await regions()
  await app.ev(`
    const s = document.querySelector(${JSON.stringify(sel)})
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, 'punch')
    s.dispatchEvent(new Event('change', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 500)); return s.value`)
  out.useLabel = await app.ev(`return document.querySelector('[data-testid="take-use-tk2"]')?.getAttribute('aria-label') ?? null`)
  await click('[data-testid="take-use-tk2"]', 700)
  out.afterPunchPick = await regions()
  out.summary = await app.ev(`return document.querySelector('[data-testid^="comp-summary-"]')?.textContent ?? null`)
  // The panel scrolls inside its dock: bring the "Use picks" row into view so the shots show the new control.
  out.pickInView = await app.ev(`const s = document.querySelector(${JSON.stringify(sel)}); s?.scrollIntoView({ block: 'end' }); await new Promise((r) => setTimeout(r, 400)); const b = s?.getBoundingClientRect(); return !!b && b.bottom <= innerHeight && b.top >= 0`)
  for (const t of THEMES) {
    await app.ev(look(t))
    await app.shot(path.join(shotsDir, `r12b-loop-record-polish-${t.id}-1366x768.png`))
  }
  await app.ev(look(THEMES[0]))
  await key('z', 'KeyZ')
  out.afterUndo1 = await regions()
  await key('z', 'KeyZ')
  out.afterUndo2 = await regions()
  out.clearDisabledAfterUndo2 = await app.ev(`return document.querySelector('[data-testid="comp-clear-${trackId}"]')?.disabled ?? null`)
  await key('y', 'KeyY')
  out.afterRedo = await regions()
  out.pass =
    out.panelShown === true &&
    JSON.stringify(out.afterWhole) === '["tk1 0.00–3.00 s"]' &&
    JSON.stringify(out.afterPunchPick) === '["tk1 0.00–1.00 s","tk2 1.00–2.00 s","tk1 2.00–3.00 s"]' &&
    JSON.stringify(out.afterUndo1) === '["tk1 0.00–3.00 s"]' &&
    JSON.stringify(out.afterUndo2) === '[]' && out.clearDisabledAfterUndo2 === true &&
    JSON.stringify(out.afterRedo) === '["tk1 0.00–3.00 s"]'
} catch (e) {
  out.error = String(e)
  out.url = await app.ev(`return location.hash + ' ' + document.title`).catch((x) => String(x))
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
