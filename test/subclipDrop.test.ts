import assert from 'node:assert/strict'
import { test } from 'node:test'
import { generateArrangement } from '../src/shared/montage/generate'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'
import { droppedSubclip, parseSubclipDragData, SUBCLIP_DRAG } from '../src/renderer/src/store/dragPayload'
import { applySubclipDrop, resolveSubclipDrop } from '../src/renderer/src/store/panelDropScope'
import * as store from '../src/renderer/src/store/project'

/** Minimal DataTransfer stand-in for PreviewPanels prefer-subclip path tests. */
function fakeDt(types: string[], data: Record<string, string>): DataTransfer {
  return {
    types,
    getData: (t: string) => data[t] ?? ''
  } as unknown as DataTransfer
}

/**
 * Same sequence PreviewPanels onDrop uses when x-mm-subclip is present (prefer over media MIME).
 * Kept here so the unit test does not import the React PreviewPanels module (window/WebGL).
 */
function previewPreferSubclipDrop(
  dt: DataTransfer | null,
  where: { scene: string; panel: string; before: string | null },
  project: { media: MediaItem[] },
  mediaProblem?: (m: MediaItem) => string | null
): null | { ok: true; seconds: number } | { ok: false; why: string } {
  const sub = droppedSubclip(dt)
  if (!sub) return null
  const resolved = resolveSubclipDrop(sub, project, mediaProblem)
  if (!resolved.ok) return { ok: false, why: resolved.why }
  if (!applySubclipDrop(where, resolved)) return { ok: false, why: 'Could not place that subclip here' }
  return { ok: true, seconds: resolved.seconds }
}

const item = (i: number, extra: Partial<MediaItem> = {}): MediaItem => ({
  id: `m${i}`,
  path: `C:/lib/${i}.mp4`,
  name: `${i}.mp4`,
  kind: 'video',
  naturalDuration: 20,
  width: 1280,
  height: 720,
  durationOverride: null,
  filter: 'inherit',
  panels: [],
  assetId: `a${i}`,
  ...extra
})

function project(media: MediaItem[] = [item(0), item(1)]): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 2, maxPanels: 2, sceneLength: 4 } }
  const r = { media, audio: [], render, panels: normalizePanels([], render.layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}

test('SUBCLIP_DRAG MIME constant matches library writer', () => {
  assert.equal(SUBCLIP_DRAG, 'application/x-mm-subclip')
})

test('parseSubclipDragData: valid payload and refuse bad rows', () => {
  assert.deepEqual(parseSubclipDragData(JSON.stringify({ mediaId: 'm0', subclipId: 'sc1', in: 1.5, out: 4.5 })), {
    mediaId: 'm0',
    subclipId: 'sc1',
    in: 1.5,
    out: 4.5
  })
  assert.equal(parseSubclipDragData(''), null)
  assert.equal(parseSubclipDragData('not-json'), null)
  assert.equal(parseSubclipDragData(JSON.stringify({ mediaId: '', in: 1, out: 2 })), null)
  assert.equal(parseSubclipDragData(JSON.stringify({ mediaId: 'm0', in: '1', out: 2 })), null)
  assert.equal(parseSubclipDragData(JSON.stringify({ mediaId: 'm0', in: 1, out: NaN })), null)
  assert.equal(parseSubclipDragData(JSON.stringify({ in: 1, out: 2 })), null)
})

test('resolveSubclipDrop: refuse missing / protected-blocked; trim span equals out-in', () => {
  const p = project([item(0), item(1, { missing: true })])
  const ok = resolveSubclipDrop({ mediaId: 'm0', in: 2, out: 5 }, p)
  assert.equal(ok.ok, true)
  if (!ok.ok) return
  assert.equal(ok.trimIn, 2)
  assert.equal(ok.seconds, 3)
  assert.equal(ok.item.id, 'm0')

  const gone = resolveSubclipDrop({ mediaId: 'nope', in: 0, out: 1 }, p)
  assert.equal(gone.ok, false)
  if (gone.ok) return
  assert.match(gone.why, /removed/i)

  const miss = resolveSubclipDrop({ mediaId: 'm1', in: 0, out: 1 }, p)
  assert.equal(miss.ok, false)
  if (miss.ok) return
  assert.match(miss.why, /missing/i)

  const blocked = resolveSubclipDrop({ mediaId: 'm0', in: 0, out: 1 }, p, () => 'Protected')
  assert.equal(blocked.ok, false)
  if (blocked.ok) return
  assert.match(blocked.why, /protected/i)

  const empty = resolveSubclipDrop({ mediaId: 'm0', in: 5, out: 5 }, p)
  assert.equal(empty.ok, false)
})

test('applySubclipDrop: inserted clip duration equals subclip span and in handle is set', () => {
  const p0 = project()
  store.load(p0, null)
  const before = store.getState().project
  const lane = before.arrangement.scenes[0].panels[0]
  const resolved = resolveSubclipDrop({ mediaId: 'm0', in: 1.5, out: 4.5 }, before)
  assert.equal(resolved.ok, true)
  if (!resolved.ok) return
  assert.equal(applySubclipDrop({ scene: before.arrangement.scenes[0].id, panel: lane.id, before: lane.clips[0]?.id ?? null }, resolved), 1)
  const after = store.getState().project
  const clips = after.arrangement.scenes[0].panels[0].clips
  assert.equal(clips.length, lane.clips.length + 1)
  const made = clips.find((c) => c.sourceId === 'm0' && Math.abs((c.in ?? 0) - 1.5) < 1e-9)
  assert.ok(made, 'trimmed clip with in=1.5')
  assert.ok(Math.abs(made!.duration - 3) < 1e-6, `duration ${made!.duration} should be 3`)
  store.undo()
  assert.equal(store.getState().project.arrangement.scenes[0].panels[0].clips.length, lane.clips.length)
})

test('PreviewPanels path: prefer x-mm-subclip when media MIME also present; duration = subclip span', () => {
  const p0 = project()
  store.load(p0, null)
  const before = store.getState().project
  const scene = before.arrangement.scenes[0]
  const lane = scene.panels[0]
  const where = { scene: scene.id, panel: lane.id, before: lane.clips[0]?.id ?? null }
  const payload = JSON.stringify({ mediaId: 'm0', subclipId: 'sc1', in: 2, out: 5 })
  // Library drag sets both media and subclip MIME; preview must prefer subclip (trimmed 3s, not full 20s).
  const dt = fakeDt(['application/x-mm-media', SUBCLIP_DRAG], {
    'application/x-mm-media': JSON.stringify(['m0']),
    [SUBCLIP_DRAG]: payload
  })
  const result = previewPreferSubclipDrop(dt, where, before)
  assert.ok(result && result.ok)
  if (!result || !result.ok) return
  assert.equal(result.seconds, 3)
  const clips = store.getState().project.arrangement.scenes[0].panels[0].clips
  const made = clips.find((c) => c.sourceId === 'm0' && Math.abs((c.in ?? 0) - 2) < 1e-9)
  assert.ok(made, 'preview path inserted trimmed clip')
  assert.ok(Math.abs(made!.duration - 3) < 1e-6, `preview drop duration ${made!.duration} should be 3`)
  assert.ok(Math.abs(made!.duration - 20) > 1, 'must not insert full media length')
  store.undo()

  assert.equal(previewPreferSubclipDrop(fakeDt(['application/x-mm-media'], { 'application/x-mm-media': '["m0"]' }), where, before), null)

  const blocked = previewPreferSubclipDrop(
    fakeDt([SUBCLIP_DRAG], { [SUBCLIP_DRAG]: payload }),
    where,
    before,
    () => 'Protected'
  )
  assert.ok(blocked && !blocked.ok)
  if (!blocked || blocked.ok) return
  assert.match(blocked.why, /protected/i)
})
