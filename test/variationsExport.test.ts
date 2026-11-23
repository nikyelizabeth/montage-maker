import assert from 'node:assert/strict'
import { test } from 'node:test'
import { generateArrangement } from '../src/shared/montage/generate'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'
import { createVariation, itemKey, type VariationOverlay } from '../src/shared/variations/model'
import { PRESET_FALLBACK_NOTICE, geometryOf, planVariationBatch, presetFor, variationFileStem } from '../src/shared/variations/exportPreset'
import { resolveVariation } from '../src/shared/variations/resolve'
import { manualReframe, reframeModes, registerReframeProvider } from '../src/shared/variations/reframeProvider'
import { applyTemplate } from '../src/shared/variations/templates'
import { readTemplateSlot } from '../src/shared/variations/slots'

const item = (i: number): MediaItem => ({ id: `m${i}`, path: `C:/lib/${i}`, name: `${i}`, kind: 'image', naturalDuration: null, width: 1000, height: 800, durationOverride: 2, filter: 'inherit', panels: [], assetId: `a${i}` })
function master(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 2, maxPanels: 2, sceneLength: 4 } }
  const r = { media: [item(0), item(1), item(2), item(3)], audio: [], render, panels: normalizePanels([], render.layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}
const clipIds = (p: Project): string[] => p.arrangement.scenes.flatMap((s) => s.panels.flatMap((pn) => pn.clips.map((c) => c.id)))
const GOALS = ['share', 'best', 'play']

function three(m: Project): VariationOverlay[] {
  const ids = clipIds(m)
  let b = applyTemplate(undefined, m.arrangement, 'youtube-16x9', { id: 'y' })!
  b = applyTemplate(b, m.arrangement, 'tiktok-reels-9x16', { id: 't', reframeClipIds: [ids[0]], focus: { x: 0.2, y: 0.4 }, maxSeconds: 30, highlights: [{ start: 1, end: 3 }] })!
  b = applyTemplate(b, m.arrangement, 'clean-version', { id: 'c', exclude: [itemKey('clip', ids[1])] })!
  return b.overlays
}

test('missing export preset falls back to master with a visible notice; present one is kept', () => {
  const m = master()
  const o = three(m)[0]
  assert.deepEqual(presetFor(o, GOALS), { goal: 'share' })
  const gone = presetFor(o, ['best'])
  assert.equal(gone.goal, null)
  assert.equal(gone.notice, PRESET_FALLBACK_NOTICE('YouTube 16:9', 'share'))
  const plan = planVariationBatch(m, [o], ['y'], { goalIds: ['best'], base: 'Show' })
  assert.ok(plan.ok && plan.notices.length === 1 && plan.jobs[0].goal === null)
})

test('export all: one job per selected variation, names include the variation, unknown / empty refused', () => {
  const m = master()
  const os = three(m)
  const plan = planVariationBatch(m, os, ['y', 't', 'c', 't'], { goalIds: GOALS, base: 'Show' })
  assert.ok(plan.ok)
  if (!plan.ok) return
  assert.deepEqual(
    plan.jobs.map((j) => j.fileStem),
    ['Show - YouTube 16-9'.replace('16-9', '169'), 'Show - TikTok Reels 916', 'Show - Clean version']
  )
  assert.ok(plan.jobs.every((j) => !/[<>:"/\\|?*]/.test(j.fileStem)))
  assert.equal(variationFileStem('A/B', ' x:y. '), 'AB - xy')
  assert.deepEqual(planVariationBatch(m, os, [], { goalIds: GOALS, base: 'S' }), { ok: false, error: 'Choose at least one variation to export.' })
  assert.equal(planVariationBatch(m, os, ['nope'], { goalIds: GOALS, base: 'S' }).ok, false)
})

test('missing audio mix fails the whole batch closed', () => {
  const m = master()
  const o = { ...three(m)[0], mixRef: 'gone' }
  assert.equal(planVariationBatch(m, [o], ['y'], { goalIds: GOALS, base: 'S', mixIds: ['other'] }).ok, false)
})

test('preview resolver equals export plan for 3 fixtures (frame, duration, crop/focus); pin is deterministic', () => {
  const m = master()
  const os = three(m)
  const plan = planVariationBatch(m, os, os.map((o) => o.id), { goalIds: GOALS, base: 'S' })
  assert.ok(plan.ok)
  if (!plan.ok) return
  const again = planVariationBatch(m, os, os.map((o) => o.id), { goalIds: GOALS, base: 'S' })
  assert.ok(again.ok && again.jobs.every((j, i) => j.pinned === plan.jobs[i].pinned))
  for (const [i, o] of os.entries()) {
    const r = resolveVariation(m, o)
    assert.ok(r.ok)
    if (!r.ok) return
    assert.deepEqual(plan.jobs[i].geometry, geometryOf(r.project, r.canvas))
    assert.equal(plan.jobs[i].pinned.includes('"variations"'), false)
  }
  assert.deepEqual(plan.jobs[1].geometry.frame, { w: 1080, h: 1920 })
  assert.deepEqual(plan.jobs[1].geometry.clips[0].aspectFocus, { '9:16': { x: 0.2, y: 0.4 } })
  assert.equal(plan.jobs[2].geometry.clips.length, clipIds(m).length - 1)
})

test('templates: recipes build ordinary overlays; teaser window excludes outside clips; lyric has a text slot', () => {
  const m = master()
  const ids = clipIds(m)
  const t = applyTemplate(undefined, m.arrangement, 'teaser-1x1', { id: 'tz', window: { in: 0, out: 1 }, maxSeconds: 15 })!
  const o = t.overlays[0]
  assert.deepEqual(o.canvas, { w: 1080, h: 1080 })
  assert.ok(o.excluded.length > 0 && o.excluded.length < ids.length)
  assert.deepEqual(readTemplateSlot(o.slots), { template: 'teaser-1x1', maxSeconds: 15, window: { in: 0, out: 1 } })
  const l = applyTemplate(undefined, m.arrangement, 'lyric-video', { id: 'l', textId: 'tx1' })!.overlays[0]
  assert.deepEqual(readTemplateSlot(l.slots)?.textSlot, { textId: 'tx1', backgroundFromMaster: true })
  assert.equal(applyTemplate(undefined, m.arrangement, 'nope', { id: 'z' }), null)
  assert.equal(applyTemplate(createVariation(undefined, { id: 'a', name: 'a', kind: 'custom' }) ?? undefined, m.arrangement, 'youtube-16x9', { id: 'a' }), null)
  assert.equal(JSON.stringify(m), JSON.stringify(master()), 'master untouched')
})

test('reframe hooks: manual only until a provider registers; manual focus clamps and never touches the master', () => {
  assert.deepEqual(reframeModes(), [{ id: 'manual', label: 'Manual' }])
  const m = master()
  const o0 = createVariation(undefined, { id: 'v', name: 'v', kind: 'vertical-9x16' })!.overlays[0]
  const id = clipIds(m)[0]
  const o = manualReframe(o0, m.arrangement, [id, 'missing'], '9:16', { x: 5, y: -1 })
  assert.deepEqual((o.overrides[itemKey('clip', id)].value as { aspectFocus: unknown }).aspectFocus, { '9:16': { x: 1, y: 0 } })
  const off = registerReframeProvider({ id: 'dummy', label: 'Dummy', suggest: async () => null })
  assert.equal(reframeModes().length, 2)
  off()
  assert.equal(reframeModes().length, 1)
})
