import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash, randomBytes } from 'node:crypto'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { applyMusicCommand, emptyMusicSection, readMusic, type MusicSection } from '../src/shared/music/model'
import { addWarpMarker, baseOf, MAX_STRETCH_INPUT_SECONDS, planStretch, removeWarpMarker, setWarpTarget, settingsOf, stretchCommand, warpEditableProblem, type StretchSettings } from '../src/shared/music/clipStretch'
import { AudioRenderJobs } from '../src/main/audioRender'
import { deriveAudio, encryptedDest, plainDest } from '../src/main/derivedAudio'
import { channelsToFloatWav, floatWavChannels, stretchTransform } from '../src/main/stretchAudio'
import type { AudioService } from '../src/main/audioService'

const SR = 48000
const clip = (id: string, start: number, length: number, extra: object = {}) => ({ id, media: { kind: 'music' as const, id: 'm' }, sourceStart: 0, length, start, anchor: 'absolute' as const, gainDb: 0, fadeIn: 0, fadeOut: 0, ...extra })
const section = (len = 1000): MusicSection => {
  const s = emptyMusicSection(SR)
  s.sources = [{ id: 'm', ref: 'C:\\a.wav', name: 'a', duration: 10, channels: 2, sampleRate: SR, contentHash: 'a'.repeat(64) }]
  s.tracks = [{ id: 'a', type: 'audio', name: 'Guitar', gainDb: 0, pan: 0, mute: false, solo: false, clips: [clip('c1', 100, len, { gainDb: 3, fadeIn: 10, fadeOut: 20, gainEnv: [{ at: 0, db: 0 }, { at: len, db: -6 }] })] }]
  return s
}
const two: StretchSettings = { ratio: 2, semitones: 0, quality: 'normal' }
const newSource = (id: string, frames: number) => ({ id, ref: `C:\\${id}.wav`, name: id, duration: frames / SR, channels: 2, sampleRate: SR })

test('stretch command: one undo step, clip points at the new audio, start/gain kept, fades and envelope scaled, original untouched', () => {
  const s = section()
  const before = JSON.stringify(s)
  const p = planStretch(s, 'c1', two)
  assert.ok(p.ok)
  assert.equal(p.plan.outputLength, 2000)
  assert.deepEqual([p.plan.startSample, p.plan.lengthSamples], [0, 1000])
  const rc = p.plan.renderSection.tracks[0]!.clips![0]!
  assert.deepEqual([rc.start, rc.sourceStart, rc.length, rc.gainDb, rc.fadeIn, rc.fadeOut, rc.gainEnv], [0, 0, 1000, 0, 0, 0, undefined], 'raw audio rendered')
  const cmd = stretchCommand(p.plan, newSource('n', 2000))
  assert.ok('op' in cmd && cmd.op === 'setClipStretch')
  const r = applyMusicCommand(s, cmd)
  assert.ok(r.ok, JSON.stringify(r))
  const c = r.section.tracks[0]!.clips![0]!
  assert.deepEqual([c.id, c.start, c.length, c.sourceStart, c.media.id, c.gainDb, c.fadeIn, c.fadeOut], ['c1', 100, 2000, 0, 'n', 3, 20, 40])
  assert.deepEqual(c.gainEnv, [{ at: 0, db: 0 }, { at: 2000, db: -6 }])
  assert.deepEqual((c.stretch as { base: unknown }).base, { media: { kind: 'music', id: 'm' }, sourceStart: 0, length: 1000 })
  assert.ok(r.section.sources!.some((x) => x.id === 'm'), 'the original source stays')
  assert.equal(r.section.sources!.find((x) => x.id === 'n')!.stretchKey, p.plan.stretch.key)
  assert.equal(JSON.stringify(s), before, 'input never changed (undo is exact)')
  assert.equal(readMusic(r.section).status, 'ok')
})

test('cache: same settings reuse the made source; any parameter change gives a new key; reset goes back to the original', () => {
  const s = section()
  const p = planStretch(s, 'c1', two)
  assert.ok(p.ok)
  const r = applyMusicCommand(s, stretchCommand(p.plan, newSource('n', 2000)) as never)
  assert.ok(r.ok)
  // Reset: no render, the clip is the original again.
  const reset = planStretch(r.section, 'c1', { ratio: 1, semitones: 0, quality: 'normal' })
  assert.ok(reset.ok && reset.plan.reset)
  const back = applyMusicCommand(r.section, stretchCommand(reset.plan) as never)
  assert.ok(back.ok)
  const c = back.section.tracks[0]!.clips![0]!
  assert.deepEqual([c.media.id, c.sourceStart, c.length, c.fadeIn, c.fadeOut, c.stretch], ['m', 0, 1000, 10, 20, undefined])
  // Same settings again: cached, nothing to render.
  const again = planStretch(back.section, 'c1', two)
  assert.ok(again.ok)
  assert.equal(again.plan.cached?.id, 'n')
  assert.equal(again.plan.stretch.key, p.plan.stretch.key)
  const reused = applyMusicCommand(back.section, stretchCommand(again.plan) as never)
  assert.ok(reused.ok)
  assert.equal(reused.section.sources!.length, 2, 'no second copy of the audio')
  // Each parameter changes the key (so the cache is invalidated and a new render is made).
  const keys = new Set([p.plan.stretch.key])
  for (const alt of [{ ...two, ratio: 1.5 }, { ...two, semitones: 3 }, { ...two, quality: 'high' as const }, { ...two, warp: [{ src: 500, dst: 800 }] }]) {
    const q = planStretch(back.section, 'c1', alt)
    assert.ok(q.ok, JSON.stringify(q))
    assert.equal(q.plan.cached, undefined)
    keys.add(q.plan.stretch.key)
  }
  assert.equal(keys.size, 5)
})

test('re-stretching a stretched, trimmed clip starts from the original range (never a stretch of a stretch)', () => {
  const s = section()
  const p = planStretch(s, 'c1', two)
  assert.ok(p.ok)
  const r = applyMusicCommand(s, stretchCommand(p.plan, newSource('n', 2000)) as never)
  assert.ok(r.ok)
  // Trim the stretched clip to its second half (derived samples 1000..2000 = original 500..1000).
  const t = applyMusicCommand(r.section, { op: 'trimClip', id: 'c1', sourceStart: 1000, length: 1000, start: 1100 })
  assert.ok(t.ok)
  assert.deepEqual(baseOf(t.section.tracks[0]!.clips![0]!), { media: { kind: 'music', id: 'm' }, sourceStart: 500, length: 500 })
  const q = planStretch(t.section, 'c1', { ratio: 0.5, semitones: 0, quality: 'draft' })
  assert.ok(q.ok)
  assert.equal(q.plan.renderSection.tracks[0]!.clips![0]!.media.id, 'm')
  assert.deepEqual([q.plan.lengthSamples, q.plan.outputLength], [500, 250])
})

test('refusals: ratio/pitch/markers out of range, too long, not an audio clip; a hostile stored stretch is refused', () => {
  const s = section()
  assert.equal(planStretch(s, 'c1', { ...two, ratio: 5 }).ok, false)
  assert.equal(planStretch(s, 'c1', { ...two, semitones: 25 }).ok, false)
  assert.equal(planStretch(s, 'c1', { ...two, warp: [{ src: 999, dst: 10 }] }).ok, false, 'segment ratio out of range')
  assert.equal(planStretch(s, 'c1', { ...two, warp: [{ src: 2000, dst: 10 }] }).ok, false, 'outside the clip')
  assert.equal(planStretch(s, 'nope', two).ok, false)
  assert.equal(planStretch(section(SR * MAX_STRETCH_INPUT_SECONDS + 1), 'c1', two).ok, false)
  const bad = section()
  ;(bad.tracks[0]!.clips![0] as Record<string, unknown>).stretch = { ratio: 2, semitones: 0, quality: 'normal', base: { media: { kind: 'music', id: '../x' }, sourceStart: 0, length: 10 }, key: 'k' }
  assert.equal(readMusic(bad).status, 'corrupt')
})

// A stand-in for the native service that renders from a real source WAV on disk (read only), like the engine does.
function fileService(source: () => Float32Array[]): AudioService {
  let total = 0
  let sent = 0
  let first = 0
  return {
    status: 'ready',
    ensureStarted: async () => true,
    request: async (r: { type: string; startSample?: number; lengthSamples?: number }) => {
      if (r.type === 'renderOffline') {
        total = r.lengthSamples!
        first = r.startSample!
        sent = 0
        return { ok: true, result: { channels: 2, bitDepth: 32, totalFrames: total } }
      }
      if (r.type === 'renderPull') {
        const ch = source()
        const n = Math.min(4096, total - sent)
        const f = new Float32Array(n * 2)
        for (let i = 0; i < n; i++) {
          const at = first + sent + i
          f[i * 2] = ch[0]![at] ?? 0
          f[i * 2 + 1] = ch[1]![at] ?? 0
        }
        sent += n
        return { ok: true, result: { frames: n, data: Buffer.from(f.buffer).toString('base64'), done: sent >= total, peak: 1, floatHash: 'h' } }
      }
      return { ok: true, result: {} }
    }
  } as unknown as AudioService
}

const sineFile = (freq: number, frames: number): Float32Array[] => {
  const x = new Float32Array(frames)
  for (let i = 0; i < frames; i++) x[i] = 0.5 * Math.sin((2 * Math.PI * freq * i) / SR)
  return [x, Float32Array.from(x)]
}

function freqOf(x: Float32Array): number {
  const cross: number[] = []
  for (let i = Math.floor(x.length * 0.2); i < Math.floor(x.length * 0.8); i++) if (x[i - 1]! < 0 && x[i]! >= 0) cross.push(i - 1 + -x[i - 1]! / (x[i]! - x[i - 1]!))
  return ((cross.length - 1) * SR) / (cross[cross.length - 1]! - cross[0]!)
}

test('render: 440 Hz source stretched 2x through the render job: exact length, pitch kept, source file hash unchanged; new settings give different audio', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-stretch-'))
  try {
    const frames = SR
    const srcFile = path.join(dir, 'source.wav')
    await writeFile(srcFile, channelsToFloatWav(sineFile(440, frames), SR))
    const hashBefore = createHash('sha256').update(await readFile(srcFile)).digest('hex')
    const out = path.join(dir, 'out')
    await mkdir(out)
    const s = section(frames)
    const jobs = new AudioRenderJobs(fileService(() => floatWavChannels(new Uint8Array(readFileSync(srcFile))).channels))
    let n = 0
    const newId = (): string => `s${++n}`
    const prep = async () => ({ ok: true, missing: [], failed: [] })
    const p = planStretch(s, 'c1', two)
    assert.ok(p.ok)
    const r = await deriveAudio({ plan: p.plan, transform: stretchTransform(p.plan), jobs, dest: plainDest(out), newId, prepare: prep })
    assert.ok(r.ok, JSON.stringify(r))
    const wav = await readFile(r.made.source.ref)
    const got = floatWavChannels(new Uint8Array(wav))
    assert.equal(got.channels[0]!.length, 2 * frames, 'output length exact in samples')
    assert.equal(r.made.source.duration, 2)
    assert.ok(Math.abs(1200 * Math.log2(freqOf(got.channels[0]!) / 440)) < 5)
    assert.equal(r.made.source.contentHash, createHash('sha256').update(wav).digest('hex'))
    assert.equal(createHash('sha256').update(await readFile(srcFile)).digest('hex'), hashBefore, 'source file unchanged')
    // Parameter change: new key, new render, different audio.
    const q = planStretch(s, 'c1', { ...two, semitones: 12 })
    assert.ok(q.ok)
    assert.notEqual(q.plan.stretch.key, p.plan.stretch.key)
    const r2 = await deriveAudio({ plan: q.plan, transform: stretchTransform(q.plan), jobs, dest: plainDest(out), newId, prepare: prep })
    assert.ok(r2.ok)
    assert.notEqual(r2.made.source.contentHash, r.made.source.contentHash)
    const got2 = floatWavChannels(new Uint8Array(await readFile(r2.made.source.ref)))
    assert.ok(Math.abs(1200 * Math.log2(freqOf(got2.channels[0]!) / 880)) < 5, '+12 st = 880 Hz')
    assert.equal(createHash('sha256').update(await readFile(srcFile)).digest('hex'), hashBefore, 'source file unchanged')
    assert.deepEqual((await readdir(out)).sort(), [`${r.made.source.id}.wav`, `${r2.made.source.id}.wav`].sort(), 'no .part or temp files')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('protected profile: the stretched audio reaches the disk only encrypted (no plain WAV, no temp files); locked makes nothing', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-stretch-p-'))
  try {
    const src = sineFile(220, 4800)
    const s = section(4800)
    const jobs = new AudioRenderJobs(fileService(() => src))
    let n = 0
    const newId = (): string => `p${++n}`
    const prep = async () => ({ ok: true, missing: [], failed: [] })
    const key = randomBytes(32)
    const p = planStretch(s, 'c1', { ratio: 1.5, semitones: -2, quality: 'high' })
    assert.ok(p.ok)
    const r = await deriveAudio({ plan: p.plan, transform: stretchTransform(p.plan), jobs, dest: encryptedDest(dir, randomBytes(16), () => key), newId, prepare: prep })
    assert.ok(r.ok, JSON.stringify(r))
    const raw = await readFile(r.made.source.ref)
    assert.equal(raw.subarray(0, 6).toString('latin1'), 'MMENC2')
    assert.equal(raw.includes(Buffer.from('RIFF')), false, 'no plain WAV header on disk')
    assert.deepEqual(await readdir(dir), [`${r.made.source.id}.wav.mmenc`], 'only the encrypted file, no temp media')
    const locked = await deriveAudio({ plan: p.plan, transform: stretchTransform(p.plan), jobs, dest: encryptedDest(dir, randomBytes(16), () => null), newId, prepare: prep })
    assert.equal(locked.ok, false)
    assert.equal((await readdir(dir)).length, 1)
    // A stretch without a transform is refused (never written unstretched).
    assert.equal((await deriveAudio({ plan: p.plan, jobs, dest: plainDest(dir), newId, prepare: prep })).ok, false)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('warp markers (DAW-E9b): add at a clip position, set target, remove; command shapes and validation', () => {
  const s = section()
  // Not stretched yet: markers are refused with a reason.
  assert.match(warpEditableProblem(s.tracks[0]!.clips![0]!)!, /Apply a stretch first/)
  const p = planStretch(s, 'c1', two)
  assert.ok(p.ok)
  const r = applyMusicCommand(s, stretchCommand(p.plan, newSource('n', 2000)) as never)
  assert.ok(r.ok)
  const c = r.section.tracks[0]!.clips![0]!
  assert.equal(warpEditableProblem(c), null)
  const now = settingsOf(c)
  // Add at 600 samples into the 2x clip: lands where base sample 300 plays now (nothing moves yet).
  const add = addWarpMarker(now, 1000, 600)
  assert.ok(add.ok)
  assert.deepEqual(add.warp, [{ src: 300, dst: 600 }])
  assert.equal(addWarpMarker({ ...now, warp: add.warp }, 1000, 600).ok, false, 'no second marker on the same spot')
  assert.equal(addWarpMarker(now, 1000, 0).ok, false, 'not on the clip edge')
  assert.equal(addWarpMarker(now, 1000, 2000).ok, false, 'not past the end')
  // Move its target to 1000: segments 300->1000 (3.33x) and 700->1000 (1.43x), both inside 0.25x..4x.
  const moved = setWarpTarget({ ...now, warp: add.warp }, 1000, 0, 1000)
  assert.ok(moved.ok)
  assert.deepEqual(moved.warp, [{ src: 300, dst: 1000 }])
  // Validated by settingsProblem: a target that would need more than 4x is refused with the reason.
  const tooFar = setWarpTarget({ ...now, warp: add.warp }, 1000, 0, 1900)
  assert.equal(tooFar.ok, false)
  assert.match((tooFar as { reason: string }).reason, /outside 0.25x to 4x/)
  assert.equal(setWarpTarget({ ...now, warp: add.warp }, 1000, 0, 2000).ok, false, 'not on or past the end')
  // Apply: one setClipStretch command carrying the marker; a new key (a new render).
  const withWarp = planStretch(r.section, 'c1', { ...now, warp: moved.warp })
  assert.ok(withWarp.ok)
  assert.notEqual(withWarp.plan.stretch.key, p.plan.stretch.key)
  assert.deepEqual(withWarp.plan.stretch.base, p.plan.stretch.base, 're-stretched from the same base, never a stretch of a stretch')
  const cmd = stretchCommand(withWarp.plan, newSource('w', 2000))
  assert.ok('op' in cmd && cmd.op === 'setClipStretch')
  assert.deepEqual((cmd.stretch as { warp?: unknown }).warp, [{ src: 300, dst: 1000 }])
  assert.equal(cmd.length, 2000, 'length still set by the ratio')
  const r2 = applyMusicCommand(r.section, cmd)
  assert.ok(r2.ok, JSON.stringify(r2))
  const c2 = r2.section.tracks[0]!.clips![0]!
  assert.deepEqual(settingsOf(c2).warp, [{ src: 300, dst: 1000 }])
  // Remove: the list is empty, the plan has no warp field and the key is the plain 2x key again (cached render reused).
  const removed = removeWarpMarker(settingsOf(c2), 0)
  assert.deepEqual(removed, [])
  const back = planStretch(r2.section, 'c1', { ...settingsOf(c2), warp: removed })
  assert.ok(back.ok)
  assert.equal(back.plan.stretch.warp, undefined)
  assert.equal(back.plan.stretch.key, p.plan.stretch.key)
  assert.equal(back.plan.cached?.id, 'n')
  // A trimmed part of a stretched clip cannot take markers (they are stored against the whole base range).
  assert.match(warpEditableProblem({ ...c2, length: 1500 })!, /whole stretched clip/)
})
