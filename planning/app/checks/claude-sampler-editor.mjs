// check: oneoff owner=claude-sampler-editor retire-after=never
// DAW-D10b cp3. Run with: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/claude-sampler-editor.mjs
// Real app, Music Studio on: the Sampler editor adds two samples (test file picker), the zones are split by key range, one edit is changed,
// undo/redo work, the project is saved and reopened with the same sampler, Mix as WAV is non-silent, and Play/Stop shows no error.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const tmp = process.env.TEMP ?? '.'
const stamp = Date.now()
const wav = path.join(tmp, `mm-sampler-editor-${stamp}.wav`)
function sine(file, hz) {
  const rate = 48000, n = rate, buf = Buffer.alloc(44 + n * 2)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin(2 * Math.PI * hz * i / rate) * 0.25 * 32767), 44 + i * 2)
  writeFileSync(file, buf)
}
const s1 = path.join(tmp, `mm-sampler-lo-${stamp}.wav`), s2 = path.join(tmp, `mm-sampler-hi-${stamp}.wav`)
sine(s1, 220); sine(s2, 440)
const sfz = path.join(tmp, `mm-sampler-patch-${stamp}.sfz`)
writeFileSync(sfz, `<group> ampeg_release=0.2 cutoff=800\n<region> sample=${path.basename(s1)} lokey=0 hikey=59 pitch_keycenter=57\n<region> sample=${path.basename(s2)} lokey=60 hikey=127 pitch_keycenter=69\n`)
const app = await startFresh({ port: 9389, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1280x800', MM_TEST_SAVE_WAV: wav, MM_TEST_PICK_AUDIO: `${s1}|${s2}`, MM_TEST_PICK_PATCH: sfz } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const setNum = (testid, v) => app.ev(`const el = document.querySelector('[data-testid="${testid}"]'); if (!el) return false; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, '${v}'); el.dispatchEvent(new Event('input', { bubbles: true })); return true`)
const sampler = async () => (await wait(1200), await app.ev(`return await window.api.getSession()`)).project.music.tracks.find((t) => t.id === 'inst1')?.instrument?.sampler
try {
  const file = await app.makeProject({ name: 'sampler-editor', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const start = starterMusicSection({})
  const pitches = [48, 52, 55, 60, 64, 67, 72, 76]
  const music = {
    ...start,
    tracks: [...start.tracks, { id: 'inst1', type: 'midi', name: 'Sampler', gainDb: 0, pan: 0, mute: false, solo: false }],
    midi: { formatVersion: 1, clips: [{ id: 'clip1', trackId: 'inst1', startTick: 0, lengthTicks: 3840, events: [],
      notes: pitches.map((pitch, i) => ({ id: 'n' + i, tick: i * 480, duration: 440, channel: 0, pitch, velocity: 96 })) }] }
  }
  const project = JSON.parse(readFileSync(file, 'utf8')); project.music = music
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await app.ev(`let b = document.querySelector('[data-studio="music"]'); if (!b) { document.querySelector('button[aria-label="Studio"]')?.click(); await new Promise((r) => setTimeout(r, 300)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((i) => i.textContent.trim() === 'Music Studio'); } for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 300)); return !!b`)
  await wait(1500)
  check('the Sampler editor is shown for the instrument clip', await app.ev(`return !!document.querySelector('[data-testid="sampler-editor"]')`))
  check('no sampler yet', !(await sampler()))

  await app.ev(`document.querySelector('[data-testid="sampler-add"]')?.click(); return true`)
  await wait(2500)
  let sm = await sampler()
  check('Add samples creates two zones', sm?.zones?.length === 2, { sm, error: await app.ev(`return document.querySelector('[data-testid="midi-edit-error"]')?.textContent ?? null`) })
  check('both samples are registered as project sources', (await app.ev(`return (await window.api.getSession()).project.music.sources?.length ?? 0`)) === 2)

  // split the keyboard: zone 0 = C0..B3 (0-59), zone 1 = 60-127
  await setNum('sampler-highNote-0', 59); await wait(300)
  await setNum('sampler-lowNote-1', 60); await wait(300)
  await setNum('sampler-rootNote-0', 57); await wait(300)
  await setNum('sampler-rootNote-1', 69); await wait(300)
  sm = await sampler()
  check('zone ranges and root keys were edited', sm?.zones?.[0]?.highNote === 59 && sm?.zones?.[1]?.lowNote === 60 && sm?.zones?.[0]?.rootNote === 57 && sm?.zones?.[1]?.rootNote === 69, sm?.zones)
  await setNum('sampler-voices', 8); await wait(300)
  check('voice count edited', (await sampler())?.voices === 8)
  await app.shot(path.join(shotsDir, 'sampler-editor.png'))
  await app.ev(`document.querySelector('[data-testid="sampler-editor"]')?.scrollIntoView({ block: 'center' }); return true`)
  await wait(500)
  await app.shot(path.join(process.cwd(), 'docs', 'help', 'music', 'images', 'sampler-editor.png'))

  // undo / redo of the last edit (voices)
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); return true`)
  await wait(500)
  const afterUndo = (await sampler())?.voices
  check('Ctrl+Z undoes the last sampler edit', afterUndo !== 8, afterUndo)
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'y', ctrlKey: true, bubbles: true })); return true`)
  await wait(500)
  check('Ctrl+Y redoes it', (await sampler())?.voices === 8, (await sampler())?.voices)

  // save, reopen, same sampler
  const before = JSON.stringify(await sampler())
  await app.ev(`return await window.api.saveProject?.()`).catch(() => {})
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true })); return true`)
  await wait(1500)
  await app.open(file, { music: true })
  await wait(1500)
  check('save and reopen keep the sampler identical', JSON.stringify(await sampler()) === before, { before, after: JSON.stringify(await sampler()) })

  // export
  const session = await app.ev(`return await window.api.getSession()`)
  const req = { range: { kind: 'all', tailSeconds: 0 }, bitDepth: 24, dither: 'none' }
  const refs = Object.fromEntries((session.project.music.sources ?? []).map((s) => [s.id, s.ref]))
  const r = await app.ev(`return await window.api.audio.render.start(${JSON.stringify(session.project.music)}, ${JSON.stringify(refs)}, ${JSON.stringify(req)})`, 60000)
  check('Mix as WAV is accepted', r?.ok === true, r)
  let job = null
  for (let i = 0; i < 120 && r?.ok; i++) {
    await wait(500)
    job = (await app.ev(`return await window.api.jobs.list()`)).find((j) => j.id === r.id)
    if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break
  }
  check('the render job finished', job?.status === 'done', job && { status: job.status, error: job.error })
  const size = existsSync(wav) ? statSync(wav).size : 0
  let peak = 0
  if (size > 44) { const buf = readFileSync(wav); for (let i = 44; i + 2 < buf.length; i += 3) { const v = Math.abs(buf.readIntLE(i, 3)); if (v > peak) peak = v } }
  check('the WAV contains sound', peak > 1000, { size, peak })

  await app.ev(`document.querySelector('[data-testid="transport-play"]')?.click(); return true`)
  await wait(2500)
  const err = await app.ev(`return document.querySelector('[data-testid="transport-error"]')?.textContent ?? null`)
  check('Play shows no transport error', !err, err)
  await app.ev(`document.querySelector('[data-testid="transport-stop"]')?.click(); return true`)
  await wait(800)

  // removing every zone returns to the built-in voice
  await app.ev(`document.querySelector('[data-testid="sampler-remove-1"]')?.click(); return true`); await wait(300)
  await app.ev(`document.querySelector('[data-testid="sampler-remove-0"]')?.click(); return true`); await wait(500)
  check('removing every zone clears the sampler', !(await sampler()), await sampler())

  // SFZ import (cp4): two regions, one unsupported opcode reported, then patch export button is available
  await app.ev(`document.querySelector('[data-testid="sampler-import-patch"]')?.click(); return true`)
  await wait(3000)
  sm = await sampler()
  check('SFZ import creates two zones with the file ranges', sm?.zones?.length === 2 && sm.zones[0].highNote === 59 && sm.zones[1].lowNote === 60 && sm.zones[1].rootNote === 69, { sm, error: await app.ev(`return document.querySelector('[data-testid="midi-edit-error"]')?.textContent ?? null`) })
  const note = await app.ev(`return document.querySelector('[data-testid="sampler-unsupported"]')?.textContent ?? null`)
  check('the unsupported SFZ opcode is reported', /cutoff/.test(note ?? ''), note)
  check('Export patch is offered', await app.ev(`return !!document.querySelector('[data-testid="sampler-export-patch"]')`))
  await app.shot(path.join(shotsDir, 'sampler-sfz-import.png'))
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'sampler-editor-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((x) => x.pass).length}/${results.length} passed`)
process.exit(results.every((x) => x.pass) ? 0 : 1)
