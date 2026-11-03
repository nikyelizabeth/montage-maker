import test from 'node:test'
import assert from 'node:assert/strict'
import { sceneCaptureKey, sceneCaptureProtected, sceneMidTime } from '../src/shared/sceneCapture'
import type { Project } from '../src/shared/types'
import type { Scene } from '../src/shared/montage/model'

const scene = (id: string, start: number, duration: number, src?: string, extra: Partial<Scene> = {}): Scene =>
  ({
    id,
    start,
    duration,
    layout: 'x',
    panels: [{ id: `${id}p0`, index: 0, mirrorOf: null, flip: 'none', offset: 0, length: duration, itemCount: 1, passLength: duration, clips: src ? [{ id: `${id}c`, sourceId: src, start: 0, duration }] : [] }],
    ...extra
  }) as unknown as Scene

const project = (scenes: Scene[], over: Record<string, unknown> = {}): Project =>
  ({
    version: 4,
    media: [
      { id: 'a', path: 'C:\\m\\a.mp4', kind: 'video', duration: 5 },
      { id: 'b', path: 'C:\\m\\b.mp4', kind: 'video', duration: 5 },
      { id: 'p', path: 'mmlib:abc123', kind: 'video', duration: 5 }
    ],
    audio: [],
    render: { resolution: '1920x1080', fps: 30 },
    panels: [],
    seed: 1,
    arrangement: { scenes, duration: 10, layers: [], texts: [] },
    ...over
  }) as unknown as Project

test('midpoint of a scene, inserted scenes and guards', () => {
  assert.equal(sceneMidTime({ start: 10, duration: 4 }, 30), 12)
  assert.equal(sceneMidTime({ start: 0, duration: 0 }, 30), 0)
  assert.equal(sceneMidTime({ start: 5, duration: 0 }, 30), 5)
  assert.equal(sceneMidTime({ start: NaN, duration: 2 }, 30), 1)
  assert.equal(sceneMidTime({ start: 3, duration: NaN }, 30), 3)
  // A one-frame scene stays on its own frame.
  const t = sceneMidTime({ start: 2, duration: 1 / 30 }, 30)
  assert.ok(t >= 2 && t < 2 + 1 / 30)
  assert.equal(sceneMidTime({ start: 1, duration: 2 }, 0), 2)
})

test('cache key changes only on relevant edits', () => {
  const s1 = scene('s1', 0, 4, 'a')
  const s2 = scene('s2', 4, 4, 'b')
  const base = sceneCaptureKey(project([s1, s2]), s1)
  // Another scene's content, music and unrelated project parts: same key.
  assert.equal(sceneCaptureKey(project([s1, scene('s2', 4, 6, 'a')]), s1), base)
  assert.equal(sceneCaptureKey(project([s1, s2], { audio: [{ id: 'm' }] }), s1), base)
  // Its own content, resolution, a text or an overlay on it: new key.
  const longer = scene('s1', 0, 5, 'a')
  const other = scene('s1', 0, 4, 'b')
  assert.notEqual(sceneCaptureKey(project([longer, s2]), longer), base)
  assert.notEqual(sceneCaptureKey(project([other, s2]), other), base)
  assert.notEqual(sceneCaptureKey(project([s1, s2], { render: { resolution: '1280x720', fps: 30 } }), s1), base)
  const withText = project([s1, s2])
  withText.arrangement.texts = [{ id: 't', start: 1, span: 2 }] as never
  assert.notEqual(sceneCaptureKey(withText, s1), base)
  const textLater = project([s1, s2])
  textLater.arrangement.texts = [{ id: 't', start: 6, span: 2 }] as never
  assert.equal(sceneCaptureKey(textLater, s1), base)
  const ov = project([s1, s2])
  ov.arrangement.layers = [{ id: 'l', scene: 's2', start: 0, duration: 1 }] as never
  assert.equal(sceneCaptureKey(ov, s1), base)
  ov.arrangement.layers = [{ id: 'l', scene: 's1', start: 0, duration: 1 }] as never
  assert.notEqual(sceneCaptureKey(ov, s1), base)
  // A title card (no media) still has a key.
  assert.ok(sceneCaptureKey(project([scene('c', 0, 2, undefined, { card: { color: '#000000' } })]), scene('c', 0, 2)))
})

test('pictures showing protected media are flagged so they stay in memory and drop on lock', () => {
  const sp = scene('s1', 0, 4, 'p')
  const sa = scene('s2', 4, 4, 'a')
  const pr = project([sp, sa])
  assert.equal(sceneCaptureProtected(pr, sp), true)
  assert.equal(sceneCaptureProtected(pr, sa), false)
})

test('background media counts for the flag and the key', () => {
  const plain = scene('s1', 0, 4, 'a')
  const bgScene = scene('s1', 0, 4, 'a', { bg: [{ source: { kind: 'media', sourceId: 'p' } }] } as never)
  const layered = scene('s1', 0, 4, 'a', { bgLayers: [{ items: [{ source: { kind: 'media', sourceId: 'p' } }] }] } as never)
  assert.equal(sceneCaptureProtected(project([plain]), plain), false)
  assert.equal(sceneCaptureProtected(project([bgScene]), bgScene), true)
  assert.equal(sceneCaptureProtected(project([layered]), layered), true)
  const rule = project([plain], { render: { resolution: '1920x1080', fps: 30, effects: { background: { source: { kind: 'media', sourceId: 'p' } } } } })
  assert.equal(sceneCaptureProtected(rule, plain), true)
  // Re-pointing the background media changes the key.
  const p1 = project([bgScene])
  const p2 = project([bgScene])
  p2.media[2] = { ...p2.media[2], path: 'mmlib:other' }
  assert.notEqual(sceneCaptureKey(p1, bgScene), sceneCaptureKey(p2, bgScene))
})
