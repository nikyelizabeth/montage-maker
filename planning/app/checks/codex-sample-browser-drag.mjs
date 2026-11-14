// check: oneoff owner=codex-sample-browser-drag retire-after=never
// DAW-D13c cp4. Run with: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/codex-sample-browser-drag.mjs
// Real app, Music Studio on, Library with one audio sample (deterministic 1 s sine WAV). The sample browser lists it. Dragging its row
// onto the sampler adds one zone; Ctrl+Z removes it, Ctrl+Y adds it again, and the project saved and reopened keeps the zone.
// Protected samples are not covered here (no protected Library fixture in this check).
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const tmp = process.env.TEMP ?? '.'
const stamp = Date.now()
const wavName = `mm-drag-${stamp}.wav`
const wav = path.join(tmp, wavName)
function sine(file, hz) {
  const rate = 48000, n = rate, buf = Buffer.alloc(44 + n * 2)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin(2 * Math.PI * hz * i / rate) * 0.25 * 32767), 44 + i * 2)
  writeFileSync(file, buf)
}
sine(wav, 220)
const app = await startFresh({ port: 9392, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const key = (k, extra = '') => app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: '${k}', ctrlKey: true, bubbles: true${extra} })); return true`)
// The instrument track's sampler zones, read from the saved session model.
const zones = async () => (await wait(800), await app.ev(`return await window.api.getSession()`)).project.music.tracks.find((t) => t.id === 'inst1')?.instrument?.sampler?.zones ?? []
// The library imports a copy under its own object name, so the source name is not the file name; the zone must point at a source.
const zoneSourceIsRegistered = async () => { const s = await app.ev(`return await window.api.getSession()`); const z = s.project.music.tracks.find((t) => t.id === 'inst1')?.instrument?.sampler?.zones?.[0]; return !!z && (s.project.music.sources ?? []).some((x) => x.id === z.media) }
try {
  const file = await app.makeProject({ name: 'sample-drag', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const start = starterMusicSection({})
  const music = {
    ...start,
    tracks: [...start.tracks, { id: 'inst1', type: 'midi', name: 'Sampler', gainDb: 0, pan: 0, mute: false, solo: false }],
    midi: { formatVersion: 1, clips: [{ id: 'clip1', trackId: 'inst1', startTick: 0, lengthTicks: 3840, events: [],
      notes: [48, 52, 55, 60].map((pitch, i) => ({ id: 'n' + i, tick: i * 480, duration: 440, channel: 0, pitch, velocity: 96 })) }] }
  }
  const project = JSON.parse(readFileSync(file, 'utf8')); project.music = music
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  // Header switcher: open the Studio menu, then pick Music (data-studio="music" in Header.tsx).
  await app.ev(`let b = document.querySelector('[data-studio="music"]'); if (!b) { (document.querySelector('button[aria-label="Studio"]') ?? [...document.querySelectorAll('button')].find((x) => /switch Studio\\)$/.test(x.getAttribute('aria-label') ?? '')))?.click(); await new Promise((r) => setTimeout(r, 300)); b = document.querySelector('[data-studio="music"]') ?? [...document.querySelectorAll('[role^="menuitem"]')].find((i) => /Music/.test(i.textContent) && !/Combined/.test(i.textContent)); } for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 300)); return !!b`)
  await wait(1500)
  await app.shot(path.join(shotsDir, 'sample-browser-drag-open.png'))
  check('the Sampler editor is shown for the instrument clip', await app.ev(`return !!document.querySelector('[data-testid="sampler-editor"]')`))
  await app.makeLibrary([wav])
  await wait(1000)
  const sample = await app.ev(`const s = await window.api.library.snapshot(); return s.assets.find((a) => a.kind === 'audio') ?? null`)
  check('the Library holds the audio sample', !!sample && sample.originalName === wavName, sample?.originalName ?? null)
  if (!sample) throw new Error('no audio sample in the Library')
  await app.ev(`const d = document.querySelector('[data-testid="sampler-editor"]'); if (d) d.open = true; return true`)
  await wait(400)
  check('the sample browser lists the sample', await app.ev(`return !!document.querySelector('[data-testid="sample-row-${sample.id}"]')`))
  check('the browser shows BPM and key as not analysed', await app.ev(`return /BPM: not analysed/.test(document.querySelector('[data-testid="sample-bpm-${sample.id}"]')?.textContent ?? '') && /Key: not analysed/.test(document.querySelector('[data-testid="sample-key-${sample.id}"]')?.textContent ?? '')`))

  // Drag the row and drop it on the sampler: the same DataTransfer carries the drag data from dragstart to drop.
  await app.ev(`const row = document.querySelector('[data-testid="sample-row-${sample.id}"]'); const target = document.querySelector('[data-testid="sampler-editor"]'); const dt = new DataTransfer();
    row.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }));
    target.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt })); return true`)
  await wait(2500)
  const afterDrop = await zones()
  check('dropping the row adds one zone', afterDrop.length === 1, afterDrop.length)
  check('the zone plays a registered source (the dropped sample)', afterDrop.length === 1 && (await zoneSourceIsRegistered()), afterDrop)
  await app.ev(`document.querySelector('[data-testid="sampler-editor"]')?.scrollIntoView({ block: 'center' }); return true`)
  await wait(600)
  await app.shot(path.join(shotsDir, 'sample-browser-sampler.png'))

  await key('z'); await wait(800)
  check('Ctrl+Z removes the zone (the drop was one undoable edit)', (await zones()).length === 0)
  await key('y'); await wait(800)
  check('Ctrl+Y adds it back', (await zones()).length === 1)

  await key('s'); await wait(1500)
  await app.open(file, { music: true })
  await wait(1500)
  check('save and reopen keep the zone', (await zones()).length === 1, await zones())
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'sample-browser-drag-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((x) => x.pass).length}/${results.length} passed`)
process.exit(results.every((x) => x.pass) ? 0 : 1)
