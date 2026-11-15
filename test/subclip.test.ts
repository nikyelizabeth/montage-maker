import assert from 'node:assert/strict'
import { test } from 'node:test'
import { enablePatches, produce } from 'immer'
import { generateArrangement } from '../src/shared/montage/generate'
import { deriveRequires, KNOWN_FEATURES, normalizeProject, withRequires } from '../src/shared/montage/migrate'
import {
  SUBCLIP_FEATURE,
  cleanSubclips,
  clampSubclips,
  createSubclip,
  removeSubclip,
  renameSubclip,
  subclipTrim,
  withSubclips
} from '../src/shared/montage/subclip'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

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

function project(media: MediaItem[] = [item(0), item(1)]): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 2, maxPanels: 2, sceneLength: 4 } }
  const r = { media, audio: [], render, panels: normalizePanels([], render.layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}

const ctx: OpsContext = { allowProtected: true, mediaItem: () => null, lib: () => null, folderExists: () => false, folderProtected: () => false, collection: () => null }
const batch = (op: string, args: Record<string, unknown>): Batch => ({ v: 1, label: 'sc', ops: [{ id: 'o0', op, args }] })
const run = (p: Project, op: string, args: Record<string, unknown>): Project => {
  const b = batch(op, args)
  const plan = planBatch(p, b, 'user', ctx)
  assert.equal(plan.ok, true, plan.errors.join())
  return produce(p, (d) => applyProjectBatch(d, b, ctx))
}

test('create / rename / remove pure helpers', () => {
  const a = createSubclip(undefined, { name: '  Intro\n', in: 1, out: 4 }, 20)
  assert.equal(a.ok, true)
  if (!a.ok) return
  assert.deepEqual(a.created, { id: 'sc1', name: 'Intro', in: 1, out: 4 })
  const b = renameSubclip(a.list, 'sc1', 'Cold open')
  assert.equal(b.ok, true)
  if (!b.ok) return
  assert.equal(b.list[0].name, 'Cold open')
  const c = removeSubclip(b.list, 'sc1')
  assert.equal(c.ok, true)
  if (!c.ok) return
  assert.equal(c.list, undefined)
  assert.equal(createSubclip(undefined, { in: 5, out: 5 }, 20).ok, false)
  assert.equal(subclipTrim({ in: 2, out: 5 })!.seconds, 3)
  assert.equal(subclipTrim({ in: 2, out: 2.005 }), null)
})

test('subclip.* ops and undo via batch plan', () => {
  const p0 = project()
  const p1 = run(p0, 'subclip.create', { mediaId: 'm0', name: 'Hook', in: 2, out: 8 })
  assert.deepEqual(p1.media[0].subclips, [{ id: 'sc1', name: 'Hook', in: 2, out: 8 }])
  const p2 = run(p1, 'subclip.rename', { mediaId: 'm0', id: 'sc1', name: 'Cold open' })
  assert.equal(p2.media[0].subclips![0].name, 'Cold open')
  const p3 = run(p2, 'subclip.remove', { mediaId: 'm0', id: 'sc1' })
  assert.equal(p3.media[0].subclips, undefined)
  assert.equal(planBatch(p0, batch('subclip.create', { mediaId: 'nope', in: 1, out: 2 }), 'user', ctx).ok, false)
  assert.equal(planBatch(p1, batch('subclip.create', { mediaId: 'm0', in: 9, out: 3 }), 'user', ctx).ok, false)
})

test('save/reopen: subclips survive normalize; empty omitted; bad rows dropped', () => {
  const p = project([item(0, { subclips: [{ id: 'sc1', name: 'A', in: 1, out: 3 }] })])
  const round = normalizeProject(JSON.parse(JSON.stringify(p)))
  assert.deepEqual(round.media[0].subclips, [{ id: 'sc1', name: 'A', in: 1, out: 3 }])
  const withBad = JSON.parse(JSON.stringify(p))
  withBad.media[0].subclips = [
    { id: 'sc1', name: 'ok', in: 1, out: 3 },
    { id: 'sc1', name: 'dup', in: 4, out: 5 },
    { id: 'x', name: 'cross', in: 8, out: 7 },
    { id: 'y', name: 'past', in: 18, out: 25 },
    7
  ]
  const cleaned = normalizeProject(withBad).media[0].subclips!
  assert.deepEqual(cleaned, [
    { id: 'sc1', name: 'ok', in: 1, out: 3 },
    { id: 'y', name: 'past', in: 18, out: 20 }
  ])
  assert.equal(cleanSubclips([], 10), undefined)
  assert.equal('subclips' in withSubclips(item(0), undefined), false)
})

test('missing source keeps subclips; relink clamps; protected path stays in project JSON', () => {
  const missing = item(0, { missing: true, subclips: [{ id: 'sc1', name: 'Keep', in: 2, out: 6 }], path: 'C:/secret/clip.mp4' })
  const p = project([missing])
  const again = normalizeProject(JSON.parse(JSON.stringify(p)))
  assert.equal(again.media[0].missing, true)
  assert.deepEqual(again.media[0].subclips, [{ id: 'sc1', name: 'Keep', in: 2, out: 6 }])
  // Relink to a shorter file: clamp Out to the new length.
  const relinked = { ...again.media[0], missing: false, naturalDuration: 4, path: 'D:/relinked/clip.mp4' }
  assert.deepEqual(clampSubclips(relinked.subclips, 4), [{ id: 'sc1', name: 'Keep', in: 2, out: 4 }])
  // Protected: subclips are project fields (encrypted with the project), never a sidecar.
  const protectedItem = item(2, { path: 'C:/Protected Library/x.mp4', subclips: [{ id: 'sc1', name: 'P', in: 0, out: 1 }] })
  const stamped = withRequires(project([protectedItem]))
  assert.ok(stamped.requires?.includes(SUBCLIP_FEATURE))
  assert.ok(KNOWN_FEATURES.includes(SUBCLIP_FEATURE))
  assert.ok(deriveRequires(stamped).includes(SUBCLIP_FEATURE))
  assert.equal(deriveRequires(project()).includes(SUBCLIP_FEATURE), false)
})

test('drag helper: subclipTrim feeds insert handles', () => {
  const t = subclipTrim({ in: 1.5, out: 4.5 }, 20)!
  assert.deepEqual(t, { trimIn: 1.5, seconds: 3 })
  assert.equal(subclipTrim({ in: 0, out: 100 }, 5)!.seconds, 5)
})
