import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { combineGraph, combineMix, combinedMusicDecision, combinedMusicSection, COMBINED_EXPORT_MIX, COMBINED_MIX_RATE, planCombinedMusic } from '../src/main/renderCombinedMix'
import { emptyMusicSection } from '../src/shared/music/model'

const sync = (videoOffsetSamples: number) => ({ videoOffsetSamples, latencySamples: 0, driftCorrection: null })

test('flag is dark until the export queue supplies the music render', () => {
  assert.equal(COMBINED_EXPORT_MIX, false)
})

test('decision: video-only and flag-off exports never ask for music; variations and a missing hook warn', () => {
  assert.equal(combinedMusicDecision({ flag: true, batch: 0, hasMusic: false, hasHook: true }), 'off')
  assert.equal(combinedMusicDecision({ flag: false, batch: 0, hasMusic: true, hasHook: true }), 'off')
  assert.equal(combinedMusicDecision({ flag: true, batch: 0, hasMusic: true, hasHook: true }), 'mix')
  assert.equal(combinedMusicDecision({ flag: true, batch: 2, hasMusic: true, hasHook: true }), 'warn')
  assert.equal(combinedMusicDecision({ flag: true, batch: 0, hasMusic: true, hasHook: false }), 'warn')
})

test('music section: absent, empty or unreadable means no music', () => {
  assert.equal(combinedMusicSection({}), null)
  assert.equal(combinedMusicSection({ music: emptyMusicSection(48000) }), null)
  assert.equal(combinedMusicSection({ music: 'junk' }), null)
  const s = emptyMusicSection(44100)
  s.tracks = [{ id: 'a', type: 'audio', name: 'A', gainDb: 0, pan: 0, mute: false, solo: false, clips: [] } as never]
  assert.equal(combinedMusicSection({ music: s })?.sampleRate, 44100)
})

test('plan: offsets, rates and frame-exact ranges', () => {
  // Whole 10 s montage, music aligned.
  assert.deepEqual(planCombinedMusic({ start: 0, end: 10 }, 44100), { sampleRate: 44100, startSample: 0, lengthSamples: 441000, leadPadOut: 0, totalOut: 480000 })
  // Positive offset: video frame 0 plays music sample 4800.
  assert.deepEqual(planCombinedMusic({ start: 1, end: 2 }, 48000, sync(4800)), { sampleRate: 48000, startSample: 52800, lengthSamples: 48000, leadPadOut: 0, totalOut: 48000 })
  // Negative offset: music starts 0.5 s into the video.
  assert.deepEqual(planCombinedMusic({ start: 0, end: 2 }, 44100, sync(-22050)), { sampleRate: 44100, startSample: 0, lengthSamples: 66150, leadPadOut: 24000, totalOut: 96000 })
  // 96 kHz and a 29.97 range (frames 30..330): length follows the frames, not a second count.
  const fps = 30000 / 1001
  const p = planCombinedMusic({ start: 30 / fps, end: 330 / fps }, 96000)!
  assert.equal(p.totalOut, Math.round((300 / fps) * COMBINED_MIX_RATE))
  assert.equal(p.startSample, Math.round((30 / fps) * 96000))
  assert.ok(Math.abs(p.lengthSamples / 96000 - p.totalOut / COMBINED_MIX_RATE) < 1 / 48000)
  // Music entirely after the range: nothing to render.
  assert.equal(planCombinedMusic({ start: 0, end: 1 }, 48000, sync(-48000)), null)
  assert.equal(planCombinedMusic({ start: 0, end: 1 }, 48000, sync(-96000)), null)
  assert.throws(() => planCombinedMusic({ start: 1, end: 1 }, 48000))
  assert.throws(() => planCombinedMusic({ start: 0, end: 1 }, 1000))
  assert.throws(() => planCombinedMusic({ start: 0, end: 1 }, 48000, sync(0.5)))
})

test('graph: exact channel sum with no normalising, limiting or fade', () => {
  const g = combineGraph({ sampleRate: 44100, startSample: 0, lengthSamples: 1, leadPadOut: 10, totalOut: 100 }, true)
  assert.match(g, /amerge=inputs=2,pan=stereo\|c0=c0\+c2\|c1=c1\+c3/)
  assert.match(g, /adelay=delays=10S:all=1/)
  assert.doesNotMatch(g, /amix|afade|alimiter|loudnorm|dynaudnorm/)
  assert.doesNotMatch(combineGraph({ sampleRate: 48000, startSample: 0, lengthSamples: 1, leadPadOut: 0, totalOut: 100 }, false), /adelay|amerge/)
})

/** A 32-bit float stereo WAV. */
function wavF32(rate: number, frames: Float32Array[]): Buffer {
  const n = frames[0]!.length
  const data = Buffer.alloc(n * 8)
  for (let i = 0; i < n; i++) {
    data.writeFloatLE(frames[0]![i]!, i * 8)
    data.writeFloatLE(frames[1]![i]!, i * 8 + 4)
  }
  const h = Buffer.alloc(44)
  h.write('RIFF', 0)
  h.writeUInt32LE(36 + data.length, 4)
  h.write('WAVEfmt ', 8)
  h.writeUInt32LE(16, 16)
  h.writeUInt16LE(3, 20)
  h.writeUInt16LE(2, 22)
  h.writeUInt32LE(rate, 24)
  h.writeUInt32LE(rate * 8, 28)
  h.writeUInt16LE(8, 32)
  h.writeUInt16LE(32, 34)
  h.write('data', 36)
  h.writeUInt32LE(data.length, 40)
  return Buffer.concat([h, data])
}

/** Left channel of a float stereo WAV (any chunk layout). */
function readLeft(buf: Buffer): Float32Array {
  let o = 12
  while (o + 8 <= buf.length) {
    const id = buf.toString('ascii', o, o + 4)
    const len = buf.readUInt32LE(o + 4)
    if (id === 'data') {
      const n = Math.floor(Math.min(len, buf.length - o - 8) / 8)
      const out = new Float32Array(n)
      for (let i = 0; i < n; i++) out[i] = buf.readFloatLE(o + 8 + i * 8)
      return out
    }
    o += 8 + len + (len & 1)
  }
  throw new Error('no data chunk')
}

const peakAt = (x: Float32Array, from: number, to: number): number => {
  let best = from
  for (let i = from; i < to; i++) if (Math.abs(x[i]!) > Math.abs(x[best]!)) best = i
  return best
}

const F32 = { codec: 'pcm', depth: 32 } as const

test('export parity smoke: 44.1 kHz music lands within 1 ms of its place, length exact, music file removed', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-combined-'))
  try {
    // Video mix: 2 s at 48 kHz, a click at 0.25 s. Music: video starts 0.5 s before music sample 0; click at music 0.5 s -> video 1.0 s.
    const plan = planCombinedMusic({ start: 0, end: 2 }, 44100, sync(-22050))!
    const v = [new Float32Array(96000), new Float32Array(96000)]
    v[0]![12000] = 0.5
    v[1]![12000] = 0.5
    const m = [new Float32Array(plan.lengthSamples), new Float32Array(plan.lengthSamples)]
    m[0]![22050] = 0.5
    m[1]![22050] = 0.5
    const video = path.join(dir, 'video.wav')
    const music = path.join(dir, 'music.wav')
    await writeFile(video, wavF32(48000, v))
    await writeFile(music, wavF32(44100, m))
    const warnings: string[] = []
    const out = await combineMix({ video, music: { file: music, sealed: false }, plan, quality: F32, work: dir, signal: new AbortController().signal, sealed: false, sealedMix: false, onWarning: (t) => warnings.push(t) })
    const left = readLeft(await readFile(out))
    assert.equal(left.length, plan.totalOut)
    assert.equal(peakAt(left, 0, 30000), 12000, 'video click unchanged')
    assert.equal(left[12000], 0.5)
    const at = peakAt(left, 30000, 96000)
    const errMs = (Math.abs(at - 48000) / 48000) * 1000
    console.log(`music click: expected sample 48000, got ${at} (${errMs.toFixed(3)} ms)`)
    assert.ok(errMs <= 1, `offset ${errMs} ms`)
    assert.equal(existsSync(music), false, 'the music render is removed')
    assert.deepEqual(warnings, [])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('export parity smoke: same-rate music is summed sample-exact (loudness equal to the plain sum)', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-combined-'))
  try {
    const plan = planCombinedMusic({ start: 0, end: 1 }, 48000)!
    const n = 48000
    const v = [new Float32Array(n), new Float32Array(n)]
    const m = [new Float32Array(n), new Float32Array(n)]
    for (let i = 0; i < n; i++) {
      v[0]![i] = v[1]![i] = 0.1 * Math.sin((2 * Math.PI * 440 * i) / 48000)
      m[0]![i] = m[1]![i] = 0.1 * Math.sin((2 * Math.PI * 1000 * i) / 48000)
    }
    const video = path.join(dir, 'video.wav')
    const music = path.join(dir, 'music.wav')
    await writeFile(video, wavF32(48000, v))
    await writeFile(music, wavF32(48000, m))
    const out = await combineMix({ video, music: { file: music, sealed: false }, plan, quality: F32, work: dir, signal: new AbortController().signal, sealed: false, sealedMix: false })
    const left = readLeft(await readFile(out))
    assert.equal(left.length, n)
    let maxErr = 0
    let eOut = 0
    let eRef = 0
    for (let i = 0; i < n; i++) {
      const ref = v[0]![i]! + m[0]![i]!
      maxErr = Math.max(maxErr, Math.abs(left[i]! - ref))
      eOut += left[i]! ** 2
      eRef += ref ** 2
    }
    const db = 10 * Math.log10(eOut / eRef)
    console.log(`sum: max sample error ${maxErr.toExponential(2)}, level difference ${db.toFixed(4)} dB`)
    assert.ok(maxErr < 1e-6, `max error ${maxErr}`)
    assert.ok(Math.abs(db) < 0.5)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('music only (no video audio) and a clipping sum warns', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-combined-'))
  try {
    const plan = planCombinedMusic({ start: 0, end: 0.5 }, 48000)!
    const m = [new Float32Array(24000).fill(0.2), new Float32Array(24000).fill(0.2)]
    m[0]![100] = 1.5
    const music = path.join(dir, 'music.wav')
    await writeFile(music, wavF32(48000, m))
    const warnings: string[] = []
    const out = await combineMix({ video: null, music: { file: music, sealed: false }, plan, quality: F32, work: dir, signal: new AbortController().signal, sealed: false, sealedMix: false, onWarning: (t) => warnings.push(t) })
    assert.equal(readLeft(await readFile(out)).length, 24000)
    assert.equal(warnings.length, 1)
    assert.match(warnings[0]!, /distorts with the music/)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('a plain music render is refused for a protected export (and removed)', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-combined-'))
  try {
    const music = path.join(dir, 'music.wav')
    await writeFile(music, wavF32(48000, [new Float32Array(10), new Float32Array(10)]))
    const plan = planCombinedMusic({ start: 0, end: 0.1 }, 48000)!
    await assert.rejects(
      combineMix({ video: null, music: { file: music, sealed: false }, plan, quality: F32, work: dir, signal: new AbortController().signal, sealed: true, sealedMix: true }),
      /not protected like this export/
    )
    assert.equal(existsSync(music), false)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
