// check: oneoff owner=claude-sampler-render retire-after=never
// DAW-D10 cp6. Run with: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/claude-sampler-render.mjs
// Real app, Music Studio on: an instrument track whose stored `instrument.sampler` points at a generated sine WAV (project media id -> absolute path ref).
// The project is saved, reopened, rendered with Mix as WAV through the real native service (sampler path), then rendered again without the sampler key;
// the two WAVs must differ (sampler really used) and the sampler one must contain sound. Also one Play/Stop with no transport error.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { existsSync, readFileSync, statSync, writeFileSync, copyFileSync } from 'node:fs'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const tmp = process.env.TEMP ?? '.'
const stamp = Date.now()
const wav = path.join(tmp, `mm-sampler-export-${stamp}.wav`)
const wavA = path.join(tmp, `mm-sampler-export-${stamp}-a.wav`)
const sample = path.join(tmp, `mm-sampler-src-${stamp}.wav`)
// 1 s mono 48 kHz 16-bit 330 Hz sine at amplitude 0.25 (a sound unlike the synth preset).
{
  const rate = 48000, n = rate, buf = Buffer.alloc(44 + n * 2)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin(2 * Math.PI * 330 * i / rate) * 0.25 * 32767), 44 + i * 2)
  writeFileSync(sample, buf)
}
const app = await startFresh({ port: 9388, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1280x800', MM_TEST_SAVE_WAV: wav } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
function peakOf(file) {
  const buf = readFileSync(file); let peak = 0
  for (let i = 44; i + 2 < buf.length; i += 3) { const v = Math.abs(buf.readIntLE(i, 3)); if (v > peak) peak = v }
  return peak
}
async function render(music, refs) {
  const req = { range: { kind: 'all', tailSeconds: 0 }, bitDepth: 24, dither: 'none' }
  const r = await app.ev(`return await window.api.audio.render.start(${JSON.stringify(music)}, ${JSON.stringify(refs)}, ${JSON.stringify(req)})`, 60000)
  let job = null
  for (let i = 0; i < 120 && r?.ok; i++) {
    await wait(500)
    job = (await app.ev(`return await window.api.jobs.list()`)).find((j) => j.id === r.id)
    if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break
  }
  return { r, job }
}
try {
  const file = await app.makeProject({ name: 'sampler-demo', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const start = starterMusicSection({})
  const pitches = [60, 64, 67, 72, 67, 64, 60, 55]
  const withSampler = {
    ...start,
    tracks: [...start.tracks, { id: 'inst1', type: 'midi', name: 'Sampler', gainDb: 0, pan: 0, mute: false, solo: false,
      instrument: { preset: 'builtin.init', sampler: { voices: 8, zones: [{ media: 'smp1', lowNote: 0, highNote: 127, rootNote: 69 }] } } }],
    midi: { formatVersion: 1, clips: [{ id: 'clip1', trackId: 'inst1', startTick: 0, lengthTicks: 3840, events: [],
      notes: pitches.map((pitch, i) => ({ id: 'n' + i, tick: i * 480, duration: 440, channel: 0, pitch, velocity: 96 })) }] }
  }
  const project = JSON.parse(readFileSync(file, 'utf8')); project.music = withSampler
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await wait(1500)
  const session = await app.ev(`return await window.api.getSession()`)
  const kept = session.project.music.tracks.find((t) => t.id === 'inst1')?.instrument?.sampler
  check('the stored sampler survives save/reopen unchanged', kept?.zones?.[0]?.media === 'smp1' && kept?.voices === 8, kept)

  const a = await render(session.project.music, { smp1: sample })
  check('Mix as WAV is accepted with a sampler track', a.r?.ok === true, a.r)
  check('the sampler render job finished', a.job?.status === 'done', a.job && { status: a.job.status, error: a.job.error })
  const size = existsSync(wav) ? statSync(wav).size : 0
  check('the sampler WAV exists and is not empty', size > 1000, size)
  const peakA = size > 44 ? peakOf(wav) : 0
  check('the sampler WAV contains sound', peakA > 1000, peakA)
  if (size > 44) copyFileSync(wav, wavA)

  // the same project without the sampler key renders the synth preset instead
  const synthMusic = JSON.parse(JSON.stringify(session.project.music))
  delete synthMusic.tracks.find((t) => t.id === 'inst1').instrument.sampler
  const b = await render(synthMusic, {})
  check('the synth render (no sampler) finished', b.job?.status === 'done', b.job && { status: b.job.status, error: b.job.error })
  const same = existsSync(wavA) && existsSync(wav) && readFileSync(wavA).equals(readFileSync(wav))
  check('the sampler render differs from the synth render (sampler really used)', !same)

  // a sampler whose media cannot be read must fail explicitly, never render silence as success
  const c = await render(session.project.music, { smp1: path.join(tmp, `mm-missing-${stamp}.wav`) })
  check('a missing sample fails the render explicitly or is refused', c.r?.ok === false || c.job?.status === 'failed', c.r?.ok === false ? c.r : c.job && { status: c.job.status, error: c.job.error })

  await app.ev(`document.querySelector('[data-testid="transport-play"]')?.click(); return true`)
  await wait(2500)
  const err = await app.ev(`return document.querySelector('[data-testid="transport-error"]')?.textContent ?? null`)
  check('Play shows no transport error', !err, err)
  await app.ev(`document.querySelector('[data-testid="transport-stop"]')?.click(); return true`)
  await wait(800)
  const err2 = await app.ev(`return document.querySelector('[data-testid="transport-error"]')?.textContent ?? null`)
  check('Stop shows no transport error', !err2, err2)
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'sampler-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((x) => x.pass).length}/${results.length} passed`)
process.exit(results.every((x) => x.pass) ? 0 : 1)
