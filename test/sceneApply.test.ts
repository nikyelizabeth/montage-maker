import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyPatches, enablePatches, produce, produceWithPatches } from 'immer'
import { generateArrangement } from '../src/shared/montage/generate'
import { normalizeProject } from '../src/shared/montage/migrate'
import {
  applySceneMarkers,
  applySceneSubclips,
  parseSceneCutTimes,
  shotRangesFromCuts
} from '../src/shared/oplayer/sceneApply'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'
import {
  matchesSf4Attributes,
  mergeSf4Chips,
  parseSf4SearchQuery
} from '../src/renderer/src/components/librarySf4Search'

enablePatches()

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

function project(media: MediaItem[] = [item(0)]): Project {
  const render = {
    ...DEFAULT_RENDER_SETTINGS,
    fps: 30,
    autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 2, maxPanels: 2, sceneLength: 4 }
  }
  const r = { media, audio: [], render, panels: normalizePanels([], render.layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}

const ctx: OpsContext = {
  allowProtected: true,
  mediaItem: () => null,
  lib: () => null,
  folderExists: () => false,
  folderProtected: () => false,
  collection: () => null
}
const batch = (op: string, args: Record<string, unknown>): Batch => ({
  v: 1,
  label: 'Apply scenes',
  ops: [{ id: 'o0', op, args }]
})

test('parseSceneCutTimes + shotRangesFromCuts', () => {
  assert.deepEqual(parseSceneCutTimes(['2', '5.5', '2']), [2, 5.5])
  assert.equal(parseSceneCutTimes([]), null)
  assert.deepEqual(
    shotRangesFromCuts([2, 5.5], 10).map((r) => ({ in: r.in, out: r.out, name: r.name })),
    [
      { in: 0, out: 2, name: 'Shot 1' },
      { in: 2, out: 5.5, name: 'Shot 2' },
      { in: 5.5, out: 10, name: 'Shot 3' }
    ]
  )
})

test('applySceneSubclips / markers additive helpers', () => {
  const subs = applySceneSubclips(undefined, [2, 8], 20)
  assert.equal(subs.ok, true)
  if (!subs.ok) return
  assert.equal(subs.added, 3)
  assert.equal(subs.list[0]!.name, 'Shot 1')
  const again = applySceneSubclips(subs.list, [2, 8], 20)
  assert.equal(again.ok, true)
  if (!again.ok) return
  assert.equal(again.list.length, 6)

  const mk = applySceneMarkers(undefined, [1, 4])
  assert.equal(mk.ok, true)
  if (!mk.ok) return
  assert.equal(mk.added, 2)
  assert.equal(mk.list[0]!.t, 1)
})

test('scenes.apply one undo step; save/reopen keeps subclips+markers; path unchanged', () => {
  const p0 = project()
  const path0 = p0.media[0]!.path
  const b = batch('scenes.apply', { mediaId: 'm0', mode: 'both', cuts: ['2', '8'] })
  assert.equal(planBatch(p0, b, 'user', ctx).ok, true)
  const [p1, , inverse] = produceWithPatches(p0, (d) => applyProjectBatch(d, b, ctx))
  assert.equal(p1.media[0]!.subclips?.length, 3)
  assert.equal(p1.arrangement.markers?.length, 2)
  assert.equal(p1.media[0]!.path, path0)

  const undone = applyPatches(p1, inverse)
  assert.equal(undone.media[0]!.subclips, undefined)
  assert.equal(undone.arrangement.markers, undefined)
  assert.equal(undone.media[0]!.path, path0)

  const round = normalizeProject(JSON.parse(JSON.stringify(p1)))
  assert.equal(round.media[0]!.subclips?.length, 3)
  assert.equal(round.arrangement.markers?.length, 2)
  assert.equal(round.media[0]!.path, path0)

  assert.equal(planBatch(p0, batch('scenes.apply', { mediaId: 'nope', mode: 'subclips', cuts: ['1'] }), 'user', ctx).ok, false)
  assert.equal(planBatch(p0, batch('scenes.apply', { mediaId: 'm0', mode: 'subclips', cuts: [] }), 'user', ctx).ok, false)
})

test('scenes.apply markers-only does not require media length', () => {
  const p0 = project([item(0, { naturalDuration: null })])
  const b = batch('scenes.apply', { mediaId: 'm0', mode: 'markers', cuts: ['1.5'] })
  assert.equal(planBatch(p0, b, 'user', ctx).ok, true)
  const p1 = produce(p0, (d) => applyProjectBatch(d, b, ctx))
  assert.equal(p1.arrangement.markers?.length, 1)
  assert.equal(p1.media[0]!.subclips, undefined)
})

test('Library shot filter: chip + typed token; broader than scenes', () => {
  const q = parseSf4SearchQuery('clip shot')
  assert.equal(q.words, 'clip')
  assert.equal(q.shot, true)
  const merged = mergeSf4Chips(parseSf4SearchQuery(''), {
    colour: 'all',
    motion: 'all',
    scenes: false,
    shot: true,
    speech: false,
    faceGroup: ''
  })
  assert.equal(merged.shot, true)
  assert.equal(matchesSf4Attributes({ originalName: 'a.mp4', tags: [], terms: 'single shot' }, merged), true)
  assert.equal(matchesSf4Attributes({ originalName: 'a.mp4', tags: [], terms: 'scene changes' }, merged), true)
  assert.equal(matchesSf4Attributes({ originalName: 'a.mp4', tags: [], terms: 'calm slow' }, merged), false)
  // Scenes chip alone still excludes single-shot-only terms.
  assert.equal(
    matchesSf4Attributes({ originalName: 'a.mp4', tags: [], terms: 'single shot' }, { words: '', scenes: true }),
    false
  )
})
