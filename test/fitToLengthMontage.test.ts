import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fitToLength, planClips, type FitChord, type FitInput } from '../src/shared/music/fitToLength'
import { fitMontagePieces } from '../src/shared/music/fitToLengthApply'
import { audioEvents, fadeFilter, fadeGain, musicTimeline } from '../src/shared/montage/audio'
import { fadeGainAt } from '../src/shared/music/clipGain'
import { generateArrangement } from '../src/shared/montage/generate'
import type { Arrangement, Recipe } from '../src/shared/montage/model'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const SR = 48000
const BAR = 2 * SR // 120 bpm, 4/4
const PICKUP = SR / 4
const BARS = 24
const LEN = PICKUP + BARS * BAR + SR
const ROOTS = [0, 0, 5, 0, 5, 0]
const downbeats = Array.from({ length: BARS }, (_, k) => PICKUP + k * BAR)
const chords: FitChord[] = ROOTS.map((root, p) => ({ startSample: p === 0 ? 0 : PICKUP + p * 4 * BAR, endSample: p === 5 ? LEN : PICKUP + (p + 1) * 4 * BAR, root, quality: 'maj' }))
const input: FitInput = { sampleRate: SR, lengthSamples: LEN, downbeats, chords, barLevelsDb: downbeats.map(() => -12) }

const media: MediaItem[] = Array.from({ length: 4 }, (_, i) => ({
  id: `m${i}`, path: `C:/lib/${i}.mp4`, name: `${i}`, kind: 'video', naturalDuration: 4, width: 1920, height: 1080, durationOverride: null, filter: 'inherit', panels: [], hasAudio: true
}))
function project(duration: number): Project {
  const r: Recipe = { media, audio: [{ id: 't0', path: 'C:/music/song.wav', name: 'song', duration }], render: { ...DEFAULT_RENDER_SETTINGS, fps: 30, videoUseNatural: true, audioFadeOut: 0 }, panels: normalizePanels([], 64), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}

test('equal-power fades: preview curve is sin(x·π/2) and the export asks FFmpeg for the same quarter-sine curve', () => {
  const f = { type: 'in' as const, start: 1, length: 2, curve: 'qsin' as const }
  assert.ok(Math.abs(fadeGain([f], 2) - Math.sin(Math.PI / 4)) < 1e-12)
  assert.ok(Math.abs(fadeGain([{ ...f, type: 'out' }], 2.5) - Math.sin((0.25 * Math.PI) / 2)) < 1e-12)
  assert.equal(fadeGain([{ type: 'in', start: 1, length: 2 }], 2), 0.5, 'linear unchanged')
  assert.equal(fadeFilter(f, 10), 'afade=t=in:st=1.000000:d=2.000000:curve=qsin')
  assert.equal(fadeFilter({ ...f, type: 'out' }, 10), 'afade=t=out:st=1.000000:d=2.000000:curve=qsin')
  assert.equal(fadeFilter({ type: 'out', start: 1, length: 2 }, 10), 'afade=t=out:st=1.000000:d=2.000000', 'linear export unchanged')
})

const ff = join(import.meta.dirname, '..', 'vendor/ffmpeg/ffmpeg.exe')
test('export parity: the real FFmpeg afade with our filter text gives the preview gains sample by sample', { skip: !existsSync(ff) && 'no vendor ffmpeg' }, () => {
  for (const type of ['in', 'out'] as const) {
    const fade = { type, start: 0.25, length: 0.5, curve: 'qsin' as const }
    const filter = fadeFilter(fade, 1)!
    const raw = execFileSync(ff, ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'aevalsrc=1:s=48000:d=1', '-af', filter, '-f', 'f32le', '-ac', '1', 'pipe:1'])
    const y = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength >> 2)
    assert.equal(y.length, 48000)
    let worst = 0
    for (let n = 0; n < y.length; n++) worst = Math.max(worst, Math.abs(y[n] - fadeGain([fade], n / 48000)))
    // One sample of a 0.5 s quarter-sine ramp moves the gain by at most π/2/24000 ≈ 6.5e-5.
    assert.ok(worst < 1e-4, `${type}: worst difference ${worst}`)
  }
})

test('fit music to video: montage pieces sit where the plan puts them; seams play the engine equal-power gains', () => {
  const target = LEN - 8 * BAR
  const plan = fitToLength(input, target)[0]
  assert.equal(plan.ending, 'exact')
  const pieces = fitMontagePieces('t0', plan)
  assert.ok(Array.isArray(pieces))
  const clips = planClips(plan)
  const tl = musicTimeline(pieces, 0)
  pieces.forEach((p, i) => {
    assert.ok(Math.abs(tl[i].start - clips[i].start / SR) < 1e-9)
    assert.ok(Math.abs(p.in - clips[i].sourceStart / SR) < 1e-12)
  })
  const p = project(LEN / SR)
  const a: Arrangement = { ...p.arrangement, duration: Math.max(p.arrangement.duration, target / SR + 1), music: pieces }
  const ev = audioEvents(p, a).filter((e) => e.channel === 'music')
  assert.equal(ev.length, pieces.length)
  // Every seam: the preview gain at sample k of the overlap equals the Music Studio / reference curve.
  for (let i = 1; i < ev.length; i++) {
    const outFade = ev[i - 1].fades.find((f) => f.type === 'out')!
    const inFade = ev[i].fades.find((f) => f.type === 'in')!
    assert.equal(outFade.curve, 'qsin')
    assert.equal(inFade.curve, 'qsin')
    const c0 = clips[i - 1]
    const c1 = clips[i]
    for (const k of [0, plan.crossfade >> 2, plan.crossfade >> 1, plan.crossfade - 1]) {
      const tB = k / SR
      const tA = (c1.start + k - c0.start) / SR
      assert.ok(Math.abs(fadeGain(ev[i].fades, tB) - fadeGainAt(k, c1.length, c1.fadeIn, c1.fadeOut, 'equalPower', 'equalPower')) < 1e-9)
      const engineA = fadeGainAt(c1.start + k - c0.start, c0.length, c0.fadeIn, c0.fadeOut, 'equalPower', 'equalPower')
      // Time-based curve vs sample-based curve: equal to within one sample of the ramp.
      assert.ok(Math.abs(fadeGain(ev[i - 1].fades, tA) - engineA) < 2 / plan.crossfade)
    }
  }
  // Older pieces without the shape keep linear crossfades.
  const plain = pieces.map(({ crossfadeShape: _s, ...rest }) => rest)
  const evPlain = audioEvents(p, { ...a, music: plain }).filter((e) => e.channel === 'music')
  assert.ok(evPlain.every((e) => e.fades.every((f) => f.curve === undefined)))
})

test('fit music to video with a cut-off ending: the last piece fades out at the target', () => {
  const target = LEN - 8 * BAR - Math.round(0.7 * SR)
  const plans = fitToLength(input, target)
  const fade = plans.find((p) => p.ending === 'fade')
  assert.ok(fade)
  const pieces = fitMontagePieces('t0', fade)
  assert.ok(Array.isArray(pieces), 'reason' in pieces ? pieces.reason : '')
  const tl = musicTimeline(pieces, 0)
  const last = pieces[pieces.length - 1]
  assert.ok(Math.abs(tl[pieces.length - 1].start + last.duration - target / SR) < 1e-9)
  assert.ok((last.fadeOut ?? 0) > 0)
})
