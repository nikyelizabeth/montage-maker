import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyPatches, enablePatches, produce } from 'immer'
import { generateArrangement } from '../src/shared/montage/generate'
import { findAttrItem, planPaste, presentGroups, pasteAttributes } from '../src/shared/montage/pasteAttributes'
import '../src/shared/colour/lookPaste'
import { setClipGrade } from '../src/shared/colour/clipGrade'
import { setClipUserLut } from '../src/shared/colour/clipUserLut'
import { cleanGradeSpec, identityGrade } from '../src/shared/colour/gradeSpec'
import { identityCurves } from '../src/shared/colour/gradeCurves'
import { identityWheels } from '../src/shared/colour/gradeWheels'
import {
  applyLookPresetToClip,
  cleanLookPreset,
  lookPresetFromClip,
  lookPresetLeaksMedia,
  LOOK_PRESET_VERSION
} from '../src/shared/colour/lookPreset'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

enablePatches()

const item = (i: number): MediaItem => ({
  id: `m${i}`,
  path: `C:/lib/${i}.jpg`,
  name: `${i}`,
  kind: 'image',
  naturalDuration: null,
  width: 1000,
  height: 800,
  durationOverride: 2,
  filter: 'inherit',
  panels: [],
  assetId: `a${i}`
})
const ctx: OpsContext = { allowProtected: true, mediaItem: () => null, lib: () => null, folderExists: () => false, folderProtected: () => false, collection: () => null }

function project(n = 4): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 2, maxPanels: 2, sceneLength: 4 } }
  const media = [item(0), item(1), item(2), item(3)]
  const r = { media, audio: [], render, panels: normalizePanels([], render.layout), seed: 3 }
  const p = { version: 4, ...r, arrangement: generateArrangement(r) } as Project
  return produce(p, (d) => {
    const panel = d.arrangement.scenes[0].panels[0]
    const base = panel.clips[0]
    panel.clips = Array.from({ length: n }, (_, i) => ({ ...base, id: `c${i}`, sourceId: 'm0', start: i * 2 }))
  })
}
const key = (p: Project, i: number): string => `${p.arrangement.scenes[0].id}/${p.arrangement.scenes[0].panels[0].id}/c${i}`
const clip = (p: Project, i: number) => p.arrangement.scenes[0].panels[0].clips[i]
const env = (p: Project) => ({ arrangement: p.arrangement, media: p.media, fps: 30 })
const batch = (p: Project, targets: string[], groups: string[]): Batch => ({
  v: 1,
  label: 'Paste',
  ops: [{ id: 'o', op: 'attributes.paste', args: { kind: 'clip', source: key(p, 0), targets, groups } }]
})

function graded(p: Project): Project {
  return produce(p, (d) => {
    const c = d.arrangement.scenes[0].panels[0].clips[0]
    setClipGrade(c, {
      ...identityGrade(),
      adjustments: { ...identityGrade().adjustments, exposure: 1.2, saturation: 0.3 },
      curves: { ...identityCurves(), rgb: { points: [{ x: 0, y: 0 }, { x: 0.5, y: 0.6 }, { x: 1, y: 1 }] } },
      wheels: { ...identityWheels(), lift: { r: 0.05, g: 0, b: -0.02, master: 0 } }
    })
    setClipUserLut(c, { id: 'builtin:soft-contrast', intensity: 0.8, order: 'grade-then-lut' })
    c.effects = { filter: { mode: 'override', value: { pick: 'single', options: [{ name: 'warm' }] } } } as never
  })
}

test('look groups offered only when present; checklist pastes chosen parts only', () => {
  const p = graded(project())
  const ids = presentGroups(findAttrItem(p.arrangement, 'clip', key(p, 0))!.item, 'clip').map((g) => g.id)
  assert.ok(ids.includes('look.correction'))
  assert.ok(ids.includes('look.curves'))
  assert.ok(ids.includes('look.wheels'))
  assert.ok(ids.includes('look.lut'))
  assert.ok(ids.includes('effects'))

  const targets = [1, 2].map((i) => key(p, i))
  const plan = planPaste(env(p), 'clip', key(p, 0), targets, ['look.correction', 'look.lut'])
  assert.ok(!('error' in plan) && plan.targets.length === 2)

  const q = produce(p, (d) => applyProjectBatch(d, batch(p, targets, ['look.correction', 'look.lut']), ctx))
  assert.equal(clip(q, 1).grade?.adjustments.exposure, 1.2)
  assert.equal(clip(q, 1).userLut?.id, 'builtin:soft-contrast')
  assert.equal(clip(q, 1).grade?.curves, undefined, 'unchosen curves stay off target')
  assert.equal(clip(q, 1).effects, undefined, 'unchosen effects stay off target')
  assert.equal(planBatch(p, batch(p, targets, ['look.correction']), 'user', ctx).ok, true)
})

test('paste look is one undo step; unchosen groups untouched', () => {
  const p = graded(project())
  const targets = [1, 2, 3].map((i) => key(p, i))
  const b = batch(p, targets, ['look.curves', 'effects'])
  let inverse: Parameters<typeof applyPatches>[1] = []
  const after = produce(p, (d) => applyProjectBatch(d, b, ctx), (_x, inv) => {
    inverse = inv
  })
  assert.ok(clip(after, 1).grade?.curves)
  assert.ok(clip(after, 1).effects)
  assert.equal(clip(after, 1).userLut, undefined)
  assert.equal(JSON.stringify(applyPatches(after, inverse)), JSON.stringify(p))
})

test('look preset round-trip; rejects media path / cube lattice leaks', () => {
  const p = graded(project())
  const src = clip(p, 0) as never
  const preset = lookPresetFromClip(src, 'Sunset soft')
  assert.ok(preset)
  assert.equal(preset!.version, LOOK_PRESET_VERSION)
  assert.equal(preset!.name, 'Sunset soft')
  assert.ok(preset!.parts.correction)
  assert.ok(preset!.parts.lut)
  assert.equal(lookPresetLeaksMedia(preset), false)

  const dst = { ...clip(p, 1) } as never
  applyLookPresetToClip(dst, preset!)
  assert.equal((dst as { grade?: { adjustments: { exposure: number } } }).grade?.adjustments.exposure, 1.2)
  assert.equal((dst as { userLut?: { id: string } }).userLut?.id, 'builtin:soft-contrast')

  assert.equal(cleanLookPreset({ name: 'bad', path: 'C:\\Users\\x\\clip.mp4', parts: { lut: true }, userLut: { id: 'x', intensity: 1, order: 'grade-then-lut' } }), null)
  assert.equal(lookPresetLeaksMedia({ name: 'cube', data: Array.from({ length: 100 }, (_, i) => i * 0.01) }), true)
  assert.ok(cleanLookPreset({ ...preset, name: '  ' }) === null)
})

test('FIX-REVIEW-1.6.20-ml: preset effects are cleaned; bad blobs drop the preset', () => {
  const base = { name: 'fx', parts: { effects: true } }
  const good = { filter: { mode: 'override', value: { pick: 'single', options: [[{ name: 'sepia' }]] } } }
  const ok = cleanLookPreset({ ...base, effects: good })
  assert.ok(ok)
  assert.deepEqual(ok!.effects, good) // valid stack round-trips unchanged
  assert.notEqual(ok!.effects, good) // and is a copy
  assert.equal(cleanLookPreset({ ...base, effects: { ...good, evil: { mode: 'off' } } }), null) // unknown key
  assert.equal(cleanLookPreset({ ...base, effects: { filter: { mode: 'run' } } }), null) // bad mode
  assert.equal(cleanLookPreset({ ...base, effects: [good] }), null) // non-object
  assert.equal(cleanLookPreset({ ...base, effects: 'x' }), null)
  const big = { filter: { mode: 'override', value: { pick: 'single', options: [[{ name: 'x'.repeat(70000) }]] } } }
  assert.equal(cleanLookPreset({ ...base, effects: big }), null) // oversized
  // Apply re-cleans: a tampered stored preset applies nothing.
  const dst = {} as never
  applyLookPresetToClip(dst, { ...ok!, effects: { junk: 1 } })
  assert.equal((dst as { effects?: unknown }).effects, undefined)
  applyLookPresetToClip(dst, ok!)
  assert.deepEqual((dst as { effects?: unknown }).effects, good)
})

test('old project without look fields: paste plan offers no look groups', () => {
  const plain = project()
  assert.deepEqual(
    presentGroups(findAttrItem(plain.arrangement, 'clip', key(plain, 0))!.item, 'clip').filter((g) => g.id.startsWith('look.')),
    []
  )
  const plan = planPaste(env(plain), 'clip', key(plain, 0), [key(plain, 1)], ['look.correction'])
  assert.ok(!('error' in plan) && plan.targets.length === 0)
})

test('direct pasteAttributes applies wheels without touching LUT', () => {
  const p = graded(project())
  const plan = planPaste(env(p), 'clip', key(p, 0), [key(p, 1)], ['look.wheels'])
  assert.ok(!('error' in plan))
  const q = produce(p, (d) => {
    pasteAttributes(env(d), 'clip', key(p, 0), plan as never)
  })
  assert.ok(clip(q, 1).grade?.wheels)
  assert.equal(clip(q, 1).userLut, undefined)
  assert.ok(cleanGradeSpec(clip(q, 1).grade).wheels)
})
