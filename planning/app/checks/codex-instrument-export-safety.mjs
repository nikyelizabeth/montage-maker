// check: oneoff owner=codex-instrument-export-safety retire-after=never
// DAW-D8c-F1 item 3: real app protected MIDI export and mid-render cancellation.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { startFresh, wait } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { keyring } = await import('../../../src/main/keyring.ts')
const { sealProject } = await import('../../../src/main/projectFile.ts')
const { decryptChunked } = await import('../../../src/main/chunked.ts')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-instrument-export-safety-'))
const output = path.join(scratch, 'mix.wav')
const marker = 'F1PrivateInstrument771923'
const app = await startFresh({ port: 9391, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_ENABLE_LOCK: '1', MM_TEST_SAVE_WAV: output, TEMP: scratch, TMP: scratch } })
function scan(dir, needles, hits = []) {
  if (!fs.existsSync(dir)) return hits
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name)
    if (entry.isSymbolicLink()) continue
    if (entry.isDirectory()) { scan(file, needles, hits); continue }
    let bytes
    try { bytes = fs.readFileSync(file) } catch (error) { if (error.code === 'ENOENT') continue; throw error }
    if (needles.some((needle) => bytes.includes(needle))) hits.push(file)
  }
  return hits
}
async function job(id) { return (await app.ev('return await window.api.jobs.list()')).find((j) => j.id === id) }
async function finished(id) {
  for (let i = 0; i < 240; i++) {
    const j = await job(id)
    if (j && ['done', 'failed', 'cancelled'].includes(j.status)) return j
    await wait(100)
  }
  throw new Error('render did not finish')
}
try {
  const file = await app.makeProject({ name: 'protected-instrument-export', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  await app.open(file)
  const project = JSON.parse(fs.readFileSync(file, 'utf8'))
  const start = starterMusicSection({})
  project.music = { ...start, tracks: [...start.tracks, { id: 'inst1', type: 'instrument', name: marker, gainDb: 0, pan: 0, mute: false, solo: false }], midi: { formatVersion: 1, clips: [{ id: 'clip1', trackId: 'inst1', startTick: 0, lengthTicks: 3840, events: [], notes: [{ id: 'n1', tick: 0, duration: 3600, channel: 0, pitch: 61, velocity: 100 }] }] } }
  keyring.setKdf({ N: 1024, r: 8, p: 1 })
  const made = await keyring.create('project', 'Isolated-project-password-1!')
  const secret = Buffer.from(keyring.keyFor(made.record.id, 'project'))
  fs.writeFileSync(file, JSON.stringify(sealProject(secret, made.record, project)))
  assert.ok((await app.ev(`return await window.api.openRecent(${JSON.stringify(file)})`)).locked)
  assert.equal((await app.ev(`return await window.api.project.unlockFile(${JSON.stringify(file)}, 'Isolated-project-password-1!')`)).protection?.id, made.record.id)
  const request = { range: { kind: 'all', tailSeconds: 0 }, bitDepth: 24, dither: 'none' }
  const rendered = await app.ev(`return await window.api.audio.render.start(${JSON.stringify(project.music)}, {}, ${JSON.stringify(request)})`)
  assert.equal(rendered.ok, true, JSON.stringify(rendered))
  assert.equal((await finished(rendered.id)).status, 'done')
  assert.equal(rendered.file, output + '.mmenc')
  const raw = fs.readFileSync(rendered.file)
  assert.equal(raw.subarray(0, 6).toString(), 'MMENC2')
  const plain = decryptChunked(secret, raw)
  assert.equal(plain.subarray(0, 4).toString(), 'RIFF')
  let peak = 0
  for (let i = 44; i + 2 < plain.length; i += 3) peak = Math.max(peak, Math.abs(plain.readIntLE(i, 3)))
  assert.ok(peak > 1000, `audible instrument peak ${peak}`)
  const needles = [Buffer.from(marker), plain.subarray(44 + 4096, 44 + 4096 + 256)]
  assert.equal(needles[1].length, 256)
  // Scan once the app has stopped, when Chromium profile databases can be read.
  assert.equal(fs.existsSync(output), false)
  console.log('PASS protected MIDI-only export: authenticated audible WAV in MMENC2', JSON.stringify({ file: rendered.file, peak, bytes: plain.length }))
  // Keep the successful export elsewhere, then cancel only after actual PCM progress.
  fs.renameSync(rendered.file, path.join(scratch, 'completed.mmenc'))
  const long = structuredClone(project.music)
  long.midi.clips[0].lengthTicks = 480 * 1200
  long.midi.clips[0].notes[0].duration = 480 * 1200
  const r = await app.ev(`return await window.api.audio.render.start(${JSON.stringify(long)}, {}, ${JSON.stringify(request)})`)
  assert.equal(r.ok, true, JSON.stringify(r))
  let running
  for (let i = 0; i < 200; i++) {
    running = await job(r.id)
    if (running?.status === 'running' && fs.existsSync(r.file + '.part') && fs.statSync(r.file + '.part').size > 1024) break
    assert.ok(!['done', 'failed', 'cancelled'].includes(running?.status), JSON.stringify(running))
    await wait(10)
  }
  assert.equal(running?.status, 'running')
  assert.ok(fs.statSync(r.file + '.part').size > 1024, 'render wrote encrypted instrument PCM before cancellation')
  await app.ev(`return await window.api.jobs.cancel(${JSON.stringify(r.id)})`)
  assert.equal((await finished(r.id)).status, 'cancelled')
  assert.equal(fs.existsSync(r.file), false)
  assert.equal(fs.existsSync(r.file + '.part'), false)
  // Scan once the app has stopped, when Chromium profile databases can be read.
  await app.stop({ keep: true }) // scanned below; the finally block's stop() removes the folders
  assert.deepEqual([...scan(app.data, needles), ...scan(app.work, needles), ...scan(scratch, needles)], [])
  console.log('PASS plaintext scan: isolated profile, work and child TEMP contain neither project marker nor rendered PCM')
  console.log('PASS mid-instrument cancellation: encrypted PCM had been written; cancelled job leaves no final or partial output and no plaintext')
  secret.fill(0); plain.fill(0)
} finally { await app.stop(); keyring.lockAll(); keyring.setKdf(null) }
