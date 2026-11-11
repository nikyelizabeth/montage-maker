import test from 'node:test'
import assert from 'node:assert/strict'
import {
  HOME_HOVER_DELAY_MS,
  HOME_PREVIEW_PROXY_SEC,
  chorusMarkerOffsetSec,
  homeHoverAllowed,
  isAcceptableStillLuma,
  lockedHomePreview,
  loudestWindowStartSec,
  lumaStats,
  pickStableVideoClip,
  pickTimelineStill,
  previewKindFor,
  stillTimeCandidates,
  timelineStillAt,
  videoClipsFromMedia
} from '../src/shared/projectPreview'

test('previewKindFor maps workspace modes', () => {
  assert.equal(previewKindFor('music'), 'music')
  assert.equal(previewKindFor('combined'), 'combined')
  assert.equal(previewKindFor('video'), 'video')
  assert.equal(previewKindFor(undefined), 'video')
})

test('pickStableVideoClip keeps previous id while present', () => {
  const clips = [
    { id: 'a', path: 'A.mp4' },
    { id: 'b', path: 'B.mp4' },
    { id: 'c', path: 'C.mp4' }
  ]
  assert.equal(pickStableVideoClip('/p/x.montage.json', clips, 'b')?.id, 'b')
  assert.equal(pickStableVideoClip('/p/x.montage.json', clips, 'gone')?.id, pickStableVideoClip('/p/x.montage.json', clips)?.id)
})

test('pickStableVideoClip is stable for the same path and set', () => {
  const clips = [
    { id: 'a', path: 'A.mp4' },
    { id: 'b', path: 'B.mp4' },
    { id: 'c', path: 'C.mp4' }
  ]
  const once = pickStableVideoClip('C:\\Projects\\song.montage.json', clips)
  const twice = pickStableVideoClip('C:\\Projects\\song.montage.json', clips)
  assert.ok(once)
  assert.equal(once?.id, twice?.id)
  // Path normalization: backslash vs slash same pick
  assert.equal(pickStableVideoClip('C:/Projects/song.montage.json', clips)?.id, once?.id)
})

test('pickStableVideoClip re-picks when the chosen clip is removed', () => {
  const all = [
    { id: 'a', path: 'A.mp4' },
    { id: 'b', path: 'B.mp4' }
  ]
  const picked = pickStableVideoClip('/proj', all)
  assert.ok(picked)
  const remaining = all.filter((c) => c.id !== picked!.id)
  const next = pickStableVideoClip('/proj', remaining, picked!.id)
  assert.ok(next)
  assert.notEqual(next.id, picked!.id)
  assert.equal(next.id, remaining[0]!.id)
})

test('videoClipsFromMedia filters video/gif with paths', () => {
  assert.deepEqual(
    videoClipsFromMedia([
      { id: '1', path: 'a.mp4', kind: 'video' },
      { id: '2', path: 'b.gif', kind: 'gif' },
      { id: '3', path: 'c.wav', kind: 'audio' },
      { id: '4', kind: 'video' },
      { path: 'd.mp4', kind: 'video' }
    ]),
    [
      { id: '1', path: 'a.mp4' },
      { id: '2', path: 'b.gif' }
    ]
  )
})

test('lockedHomePreview exposes no media', () => {
  const p = lockedHomePreview('music')
  assert.equal(p.locked, true)
  assert.equal(p.stillUrl, null)
  assert.equal(p.playUrl, null)
})

test('homeHoverAllowed gates pref, lock, kind, recording, quiet, motion', () => {
  const base = { pref: 'on' as const, locked: false, kind: 'music' as const, recording: false, quiet: false, reducedMotion: false }
  assert.equal(homeHoverAllowed(base), true)
  assert.equal(homeHoverAllowed({ ...base, pref: 'off' }), false)
  assert.equal(homeHoverAllowed({ ...base, locked: true }), false)
  assert.equal(homeHoverAllowed({ ...base, kind: 'video' }), false)
  assert.equal(homeHoverAllowed({ ...base, recording: true }), false)
  assert.equal(homeHoverAllowed({ ...base, quiet: true }), false)
  assert.equal(homeHoverAllowed({ ...base, reducedMotion: true }), false)
  assert.equal(HOME_HOVER_DELAY_MS, 700)
  assert.equal(HOME_PREVIEW_PROXY_SEC, 20)
})

test('lumaStats + isAcceptableStillLuma reject near-black / low contrast', () => {
  const black = new Uint8Array(100).fill(0)
  const white = new Uint8Array(100).fill(255)
  const flat = new Uint8Array(100).fill(128)
  const textured = Uint8Array.from({ length: 100 }, (_, i) => (i % 2 === 0 ? 40 : 200))
  const b = lumaStats(black)
  assert.equal(isAcceptableStillLuma(b.mean, b.stddev), false)
  const w = lumaStats(white)
  assert.equal(isAcceptableStillLuma(w.mean, w.stddev), false)
  const f = lumaStats(flat)
  assert.equal(isAcceptableStillLuma(f.mean, f.stddev), false)
  const t = lumaStats(textured)
  assert.equal(isAcceptableStillLuma(t.mean, t.stddev), true)
})

test('stillTimeCandidates start at mid and stay in 25–75%', () => {
  const c = stillTimeCandidates(100)
  assert.ok(c.length >= 3)
  assert.equal(c[0], 50)
  for (const t of c) {
    assert.ok(t >= 25 - 1e-9 && t <= 75 + 1e-9)
  }
  assert.deepEqual(stillTimeCandidates(0), [])
})

test('pickTimelineStill skips black intro title card and picks mid content; stable across reloads', () => {
  const arrangement = {
    duration: 100,
    scenes: [
      {
        start: 0,
        duration: 10,
        card: { color: '#000000', template: 'intro' as const },
        panels: [{ clips: [{ sourceId: null, start: 0, duration: 10 }] }]
      },
      {
        start: 10,
        duration: 80,
        panels: [
          {
            clips: [
              { sourceId: 'intro-fade', start: 0, duration: 5, in: 0 },
              { sourceId: 'chorus-shot', start: 5, duration: 75, in: 2 }
            ]
          }
        ]
      },
      { start: 90, duration: 10, panels: [{ clips: [{ sourceId: 'outro', start: 0, duration: 10 }] }] }
    ]
  }
  const atMid = timelineStillAt(arrangement, 50)
  assert.equal(atMid?.sourceId, 'chorus-shot')
  assert.ok((atMid?.sourceTime ?? 0) > 2)

  const pick = pickTimelineStill(arrangement)
  assert.ok(pick)
  assert.equal(pick!.sourceId, 'chorus-shot')
  assert.ok(pick!.timelineTime >= 25 && pick!.timelineTime <= 75)

  const again = pickTimelineStill(arrangement, { timelineTime: pick!.timelineTime, sourceId: pick!.sourceId })
  assert.equal(again?.sourceId, pick!.sourceId)
  assert.equal(again?.timelineTime, pick!.timelineTime)
})

test('chorusMarkerOffsetSec prefers a Chorus-named marker', () => {
  assert.equal(chorusMarkerOffsetSec([{ sample: 48000, name: 'Verse' }, { sample: 48000 * 32, name: 'Chorus' }], 48000), 32)
  assert.equal(chorusMarkerOffsetSec([{ sample: 100, name: 'Intro' }], 48000), null)
  assert.equal(chorusMarkerOffsetSec(undefined, 48000), null)
})

test('loudestWindowStartSec picks the peak that still fits the window', () => {
  // hops of 1s; loudest at index 40 (=40s); window 15s; duration 100 → ok
  const rms = Array.from({ length: 100 }, (_, i) => (i === 40 ? 0.9 : 0.1))
  assert.equal(loudestWindowStartSec(rms, 1, 15, 100), 40)
  // peak too late to fit 15s → earlier peak wins among those that fit
  const late = Array.from({ length: 100 }, (_, i) => (i === 95 ? 1 : i === 10 ? 0.5 : 0.1))
  assert.equal(loudestWindowStartSec(late, 1, 15, 100), 10)
  assert.equal(loudestWindowStartSec([], 1, 15, 100), 0)
})
