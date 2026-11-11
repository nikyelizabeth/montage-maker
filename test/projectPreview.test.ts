import test from 'node:test'
import assert from 'node:assert/strict'
import {
  HOME_HOVER_DELAY_MS,
  homeHoverAllowed,
  lockedHomePreview,
  pickStableVideoClip,
  previewKindFor,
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
})
