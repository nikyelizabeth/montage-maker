import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SYNC_BIN_SEC, buildAngles, snapTime, switchAngle, syncTake, takeEnvelope, type SyncedTake } from '../src/renderer/src/store/musicVideo/cmWave2Takes'
import type { Arrangement } from '../src/shared/montage/model'
import type { MediaItem } from '../src/shared/types'

/** Deterministic pseudo-random numbers 0..1. */
function rng(seed: number): () => number {
  let s = seed >>> 0
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32)
}

/** A song-like level curve at 20 bins a second: a low bed with irregular hits that decay. */
function songCurve(seconds: number, seed: number): Float32Array {
  const r = rng(seed)
  const e = new Float32Array(Math.round(seconds / SYNC_BIN_SEC))
  let lvl = 0.2
  for (let b = 0; b < e.length; b++) {
    lvl = Math.max(0.15, lvl * 0.8)
    if (r() < 0.12) lvl = 0.5 + r() * 0.5
    e[b] = lvl
  }
  return e
}

test('takeEnvelope: 100 peaks a second become 20 levels a second, loudest = 1', () => {
  const peaks = new Uint8Array(100).fill(50)
  peaks.fill(200, 20, 25)
  const env = takeEnvelope(peaks)
  assert.equal(env.length, 20)
  assert.equal(env[4], 1)
  assert.equal(env[0], 0.25)
  assert.equal(takeEnvelope(new Uint8Array(0)).length, 0)
})

test('syncTake: finds where a take starts in the song (later, earlier), and is unsure of an unrelated take', () => {
  const song = songCurve(60, 7)
  const noise = rng(99)
  // Take 1: the song from 12.3 s to 52.3 s, quieter and with room noise.
  const t1 = Float32Array.from(song.subarray(246, 1046), (v) => v * 0.6 + noise() * 0.05)
  const s1 = syncTake(song, t1)
  assert.ok(s1 && Math.abs(s1.offset - 12.3) <= SYNC_BIN_SEC, `offset ${s1?.offset}`)
  assert.equal(s1!.sure, true)
  // Take 2: rolling 3 s before the song starts.
  const pre = songCurve(3, 5)
  const t2 = new Float32Array(pre.length + 600)
  t2.set(pre)
  t2.set(song.subarray(0, 600), pre.length)
  const s2 = syncTake(song, t2)
  assert.ok(s2 && Math.abs(s2.offset + 3) <= SYNC_BIN_SEC, `offset ${s2?.offset}`)
  assert.equal(s2!.sure, true)
  // A different performance: no clear winner.
  const s3 = syncTake(song, songCurve(40, 1234))
  assert.equal(s3 === null || s3.sure === false, true)
  // Too short to say.
  assert.equal(syncTake(song, song.subarray(0, 40)), null)
})

test('snapTime: nearest beat, nearest bar line, or just the frame', () => {
  const beats = Array.from({ length: 16 }, (_, k) => k * 0.5)
  assert.equal(snapTime(2.7, beats, 4, 'beat', 30), 2.5)
  assert.equal(snapTime(2.7, beats, 4, 'bar', 30), 2)
  assert.equal(snapTime(3.1, beats, 4, 'bar', 30), 4)
  assert.equal(snapTime(2.71, beats, 4, 'off', 10), 2.7)
  assert.equal(snapTime(2.71, [], 4, 'beat', 10), 2.7)
})

const item = (id: string, len: number): MediaItem => ({ id, path: `C:/takes/${id}.mp4`, name: `${id}.mp4`, kind: 'video', naturalDuration: len, width: 1920, height: 1080, durationOverride: null, filter: 'inherit', panels: [], hasAudio: true })

/** One empty scene with one video panel (a music video before any footage). */
function empty(): Arrangement {
  return { scenes: [{ id: 's1', start: 0, duration: 1, panels: [{ id: 'p1', offset: 0, mirrorOf: null, clips: [] }] }], duration: 1 } as unknown as Arrangement
}

test('buildAngles + switchAngle: lays the first take in sync, stacks the others, switches angles with hard cuts in sync', () => {
  const A: SyncedTake = { sourceId: 'A', offset: 2, length: 30 }
  const B: SyncedTake = { sourceId: 'B', offset: -1, length: 40 }
  const takes = [A, B]
  const items = new Map([
    ['A', item('A', 30)],
    ['B', item('B', 40)]
  ])
  const a = empty()
  const r = buildAngles(a, takes, 30, items, 25)
  assert.deepEqual(r, { laid: 1, stacked: 1, skipped: 0 })
  const clips = () => a.scenes[0]!.panels[0]!.clips
  assert.deepEqual(
    clips().map((c) => [c.sourceId, c.start, c.duration, c.in ?? 0]),
    [
      [null, 0, 2, 0],
      ['A', 2, 23, 0]
    ]
  )
  assert.deepEqual(clips()[1]!.alts, [{ id: 'alt1', sourceId: 'B', in: 3, kind: 'take' }])
  // Building again restacks instead of adding duplicates.
  buildAngles(a, takes, 30, items, 25)
  assert.equal(clips()[1]!.alts!.length, 1)

  // Switch to B at 10 s: hard cut there; the second half shows B in sync (song 10 s = B 11 s), A stacked in sync.
  assert.deepEqual(switchAngle(a, 10, B, takes, 30, items), { ok: true, split: true })
  const sync = () => clips().map((c) => [c.sourceId, c.start, c.duration, c.in ?? 0, (c.alts ?? []).map((k) => `${k.sourceId}@${k.in ?? 0}`).join()])
  assert.deepEqual(sync(), [
    [null, 0, 2, 0, ''],
    ['A', 2, 8, 0, 'B@3'],
    ['B', 10, 15, 11, 'A@8']
  ])
  assert.deepEqual(switchAngle(a, 12, B, takes, 30, items), { ok: false, reason: 'This angle is already showing here.' })
  assert.deepEqual(switchAngle(a, 1, A, takes, 30, items), { ok: false, reason: 'No footage here. Build angles first.' })
  // Back to A at 15 s.
  assert.deepEqual(switchAngle(a, 15, A, takes, 30, items), { ok: true, split: true })
  assert.deepEqual(sync().slice(2), [
    ['B', 10, 5, 11, 'A@8'],
    ['A', 15, 10, 13, 'B@16']
  ])
  // A switch exactly on a cut changes that clip only (no split).
  assert.deepEqual(switchAngle(a, 10, A, takes, 30, items), { ok: true, split: false })
  assert.deepEqual(sync()[2], ['A', 10, 5, 8, 'B@11'])
  assert.equal(clips().reduce((n, c) => n + c.duration, 0), 25)
})

test('L4/L5: a hand-stacked alternate of take media survives a restack; after a switch every choice keeps its own kind', () => {
  const A: SyncedTake = { sourceId: 'A', offset: 0, length: 30 }
  const B: SyncedTake = { sourceId: 'B', offset: 0, length: 30 }
  const takes = [A, B]
  const items = new Map([
    ['A', item('A', 30)],
    ['B', item('B', 30)],
    ['S', item('S', 30)]
  ])
  // The track already holds the person's own shot S (not a take), with B stacked by hand (no kind) at in 5.
  const a = { scenes: [{ id: 's1', start: 0, duration: 20, panels: [{ id: 'p1', offset: 0, mirrorOf: null, clips: [{ id: 'c1', sourceId: 'S', start: 0, duration: 20, hold: 0, alts: [{ id: 'alt1', sourceId: 'B', in: 5 }] }] }] }], duration: 20 } as unknown as Arrangement
  buildAngles(a, takes, 30, items, 20)
  const c = () => a.scenes[0]!.panels[0]!.clips
  assert.deepEqual(c()[0]!.alts!.map((k) => [k.sourceId, k.in ?? 0, k.kind ?? '-']), [['B', 5, '-'], ['A', 0, 'take'], ['B', 0, 'take']])
  buildAngles(a, takes, 30, items, 20)
  assert.equal(c()[0]!.alts!.filter((k) => k.kind !== 'take').length, 1, 'the hand-stacked one is kept on restack')
  assert.deepEqual(switchAngle(a, 0, B, takes, 30, items), { ok: true, split: false })
  assert.equal(c()[0]!.sourceId, 'B')
  assert.equal(c()[0]!.in ?? 0, 0, 'the synced take, not the hand-stacked one')
  const kinds = Object.fromEntries(c()[0]!.alts!.map((k) => [`${k.sourceId}@${k.in ?? 0}`, k.kind ?? '-']))
  assert.deepEqual(kinds, { 'B@5': '-', 'A@0': 'take', 'S@0': '-' }, 'the displaced own shot S is not labelled a take')
})

test('L6: buildAngles does not wipe a filler that carries a title (that track is skipped)', () => {
  const A: SyncedTake = { sourceId: 'A', offset: 0, length: 30 }
  const a = { scenes: [{ id: 's1', start: 0, duration: 10, panels: [{ id: 'p1', offset: 0, mirrorOf: null, clips: [{ id: 'f1', sourceId: null, start: 0, duration: 10, hold: 0, title: { text: 'Intro' } }] }] }], duration: 10 } as unknown as Arrangement
  const r = buildAngles(a, [A], 30, new Map([['A', item('A', 30)]]), 10)
  assert.deepEqual(r, { laid: 0, stacked: 0, skipped: 1 })
  assert.deepEqual(a.scenes[0]!.panels[0]!.clips.map((k) => [k.id, k.sourceId]), [['f1', null]])
})

test('switchAngle: a take that ends early plays to its end, then the clip carries on in sync; a take not yet rolling is refused', () => {
  const A: SyncedTake = { sourceId: 'A', offset: 0, length: 30 }
  const C: SyncedTake = { sourceId: 'C', offset: 4, length: 10 } // song 4..14 s
  const takes = [A, C]
  const items = new Map([
    ['A', item('A', 30)],
    ['C', item('C', 10)]
  ])
  const a = empty()
  buildAngles(a, takes, 30, items, 20)
  const clips = () => a.scenes[0]!.panels[0]!.clips
  // C does not cover the whole 0-20 s clip, so it is not stacked there.
  assert.deepEqual(clips().map((c) => [c.sourceId, c.start, c.duration, (c.alts ?? []).length]), [['A', 0, 20, 0]])
  assert.deepEqual(switchAngle(a, 2, C, takes, 30, items), { ok: false, reason: 'This take does not cover this part of the song.' })
  assert.deepEqual(switchAngle(a, 6, C, takes, 30, items), { ok: true, split: true })
  assert.deepEqual(
    clips().map((c) => [c.sourceId, c.start, c.duration, c.in ?? 0, (c.alts ?? []).map((k) => `${k.sourceId}@${k.in ?? 0}`).join()]),
    [
      ['A', 0, 6, 0, ''],
      ['C', 6, 8, 2, 'A@6'],
      ['A', 14, 6, 14, '']
    ]
  )
})
