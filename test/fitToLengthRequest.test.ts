import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createMusicAnalyser, type MusicDeps } from '../src/main/library/musicAnalysis'
import type { LoopSource } from '../src/main/library/loopFind'
import type { MusicDetection } from '../src/shared/music/musicDetect'
import { validateFitRequest } from '../src/shared/music/fitToLengthRequest'

// 44.1 kHz, 120 bpm (beat 22050, bar 88200), 24 bars from 0.25 s, chords C C F C F C per 4-bar phrase, 1 s tail.
const SR = 44100
const BEAT = SR / 2
const BAR = 4 * BEAT
const PICKUP = SR / 4
const LEN = PICKUP + 24 * BAR + SR
const ROOTS = [0, 0, 5, 0, 5, 0]
const beats = Array.from({ length: 96 }, (_, k) => PICKUP + k * BEAT)
const detection: MusicDetection = {
  sampleRate: SR,
  tempo: { bpm: 120, confidence: 0.9, beats },
  key: { tonic: 0, mode: 'major', confidence: 0.8 },
  chords: ROOTS.map((root, p) => ({ startSample: p === 0 ? 0 : PICKUP + p * 4 * BAR, endSample: p === 5 ? LEN : PICKUP + (p + 1) * 4 * BAR, root, quality: 'maj' as const, confidence: 0.9 })),
  structure: { onsets: beats, beatsPerBar: 4, downbeats: beats.filter((_, k) => k % 4 === 0), downbeatConfidence: 0.8 }
}

function setup(): { deps: MusicDeps; log: string[]; writes: { shared: number; sealed: number }; sources: Record<string, LoopSource | null> } {
  const log: string[] = []
  const writes = { shared: 0, sealed: 0 }
  const sources: Record<string, LoopSource | null> = {
    s1: { ref: 'mmlib:s1', contentHash: 'a'.repeat(64), sampleRate: SR, protected: false } as LoopSource,
    p1: { ref: 'mmlib:p1', contentHash: 'c'.repeat(64), sampleRate: SR, protected: true } as LoopSource
  }
  const deps: MusicDeps = {
    lookup: async (id) => sources[id] ?? null,
    decode: async (s) => {
      log.push(`decode:${s.ref}`)
      const x = new Float32Array(LEN)
      for (let n = 0; n < LEN; n++) x[n] = 0.2 * Math.sin((2 * Math.PI * 220 * n) / SR)
      return x
    },
    detect: async () => {
      log.push('detect')
      return structuredClone(detection)
    },
    persist: async () => { writes.shared++ },
    restore: async () => null,
    sealed: { read: async () => null, write: async () => { writes.sealed++ } }
  }
  return { deps, log, writes, sources }
}

test('fit: detects when needed, then plans an exact same-chord cut to the target; plans are positions only', async () => {
  const t = setup()
  const a = createMusicAnalyser(t.deps)
  const r = await a.fit('s1', { targetSeconds: (LEN - 8 * BAR) / SR })
  assert.ok(r.ok, r.ok ? '' : r.error)
  assert.equal(r.sampleRate, SR)
  assert.ok(r.plans.length >= 1 && r.plans.length <= 4)
  assert.equal(r.plans[0].ending, 'exact')
  assert.deepEqual(t.log, ['decode:mmlib:s1', 'detect', 'decode:mmlib:s1'])
  // A second request reuses the stored detection (decode only, for the bar levels).
  await a.fit('s1', { targetSeconds: 60, count: 2 })
  assert.deepEqual(t.log.slice(3), ['decode:mmlib:s1'])
})

test('fit: a part of the item and pins are honoured; the protected item is never written by a fit', async () => {
  const t = setup()
  const a = createMusicAnalyser(t.deps)
  const pinned = await a.fit('p1', { targetSeconds: (LEN - 8 * BAR) / SR, pins: [{ start: (PICKUP + 5 * BAR) / SR, end: (PICKUP + 6 * BAR) / SR }] })
  assert.ok(pinned.ok)
  for (const p of pinned.plans) for (const s of p.seams) if (s.in > s.out) assert.ok(!(PICKUP + 5 * BAR < s.in && PICKUP + 6 * BAR > s.out))
  const sealedAfterDetect = t.writes.sealed
  const part = await a.fit('p1', { targetSeconds: 20, from: (PICKUP + 4 * BAR) / SR, to: (PICKUP + 20 * BAR) / SR })
  assert.ok(part.ok)
  assert.equal(part.plans[0].sourceLength, 16 * BAR)
  assert.equal(t.writes.sealed, sealedAfterDetect, 'fitting writes nothing')
  assert.equal(t.writes.shared, 0, 'protected analysis never goes to the shared snapshot')
})

test('fit: refusals are user-facing; a locked protected item is unavailable', async () => {
  const t = setup()
  const a = createMusicAnalyser(t.deps)
  assert.deepEqual(await a.fit('s1', { targetSeconds: 0 }), { ok: false, error: 'The target length must be between 0.5 seconds and 6 hours.' })
  assert.equal((await a.fit('s1', { targetSeconds: 10, from: 5, to: 2 })).ok, false)
  assert.throws(() => validateFitRequest({ targetSeconds: 10, pins: Array.from({ length: 65 }, () => ({ start: 0, end: 1 })) }), /at most 64/)
  assert.throws(() => validateFitRequest({ targetSeconds: 10, count: 9 }), /1 to 4/)
  t.sources.p1 = null
  const locked = await a.fit('p1', { targetSeconds: 10 })
  assert.equal(locked.ok, false)
  // No bars: a detection without a tempo cannot be fitted.
  const t2 = setup()
  t2.deps.detect = async () => ({ ...structuredClone(detection), tempo: null, structure: { onsets: [], beatsPerBar: 4, downbeats: [], downbeatConfidence: 0 } })
  const none = await createMusicAnalyser(t2.deps).fit('s1', { targetSeconds: 10 })
  assert.equal(none.ok, false)
  assert.match(none.ok ? '' : none.error, /No bars/)
})
