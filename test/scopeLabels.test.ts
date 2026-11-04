import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import type { Scoped } from '../src/shared/montage/effects'
import type { Arrangement } from '../src/shared/montage/model'
import { generateArrangement } from '../src/shared/montage/generate'
import { allRefs } from '../src/shared/montage/edit'
import { canResetToInherited, effectScopeLabel, MEDIA_SCOPE_NOUN, scopeMarker } from '../src/shared/scopeLabels'
import { DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'

;(globalThis as unknown as { window: unknown }).window = { api: { ops: {}, library: { op: async () => ({}) } } }
const store = await import('../src/renderer/src/store/project')
const { applyToRefs } = await import('../src/renderer/src/store/clipEdits')

test('effect scope labels name what a setting changes', () => {
  assert.equal(effectScopeLabel('clip'), 'This clip')
  assert.equal(effectScopeLabel('clip', 3), 'These 3 clips')
  assert.equal(effectScopeLabel('scene'), 'This scene')
  assert.equal(effectScopeLabel('panel'), 'This panel in this scene')
  assert.equal(effectScopeLabel('project'), 'Project')
  assert.deepEqual(MEDIA_SCOPE_NOUN, { clip: 'This clip', scene: 'This scene', panel: 'Whole panel' })
})

test('markers: local, inherited, mixed; reset only where a rule exists', () => {
  const own: Scoped<unknown> = { mode: 'override', value: 1 }
  const inh: Scoped<unknown> = { mode: 'inherit', value: 1 }
  assert.equal(scopeMarker('clip', own), 'local')
  assert.equal(scopeMarker('clip', { mode: 'off' }), 'local')
  assert.equal(scopeMarker('clip', undefined), 'inherited')
  assert.equal(scopeMarker('scene', inh), 'inherited')
  assert.equal(scopeMarker('clip', 'mixed'), 'mixed')
  assert.equal(scopeMarker('project', undefined), 'local')
  assert.equal(canResetToInherited('clip', own), true)
  assert.equal(canResetToInherited('clip', undefined), false)
  assert.equal(canResetToInherited('project', own), false)
  assert.equal(canResetToInherited('panel', 'mixed'), true)
})

test('multi-select: one edit over several clips is one undo step', () => {
  const media: MediaItem[] = Array.from({ length: 4 }, (_, i) => ({ id: `m${i}`, path: `C:/x/${i}.jpg`, name: `${i}.jpg`, kind: 'image' as const, naturalDuration: null, width: 10, height: 10, durationOverride: null, filter: 'inherit' as const, panels: [i % 4] }))
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 2 })
  const filled = { ...p, media: media.map((m) => ({ ...m, durationOverride: 2, panels: [] as number[] })) }
  store.load({ ...filled, arrangement: generateArrangement(filled) }, 'C:/p.montage.json')
  const a = (): Arrangement => store.getState().project.arrangement as unknown as Arrangement
  const refs = allRefs(a()).slice(0, 3)
  assert.ok(refs.length >= 2, 'several clips to edit')
  const flips = (): (string | undefined)[] => allRefs(a()).slice(0, 3).map((r) => a().scenes.find((s) => s.id === r.scene)?.panels.find((q) => q.id === r.panel)?.clips.find((c) => c.id === r.clip)?.flip)
  const before = flips()
  assert.equal(applyToRefs(refs, { flip: 'h' }, 'Flip'), refs.length)
  assert.ok(flips().every((f) => f === 'h'))
  store.undo()
  assert.deepEqual(flips(), before)
})

test('the scope label is shown by the shared scope card and the clip fields', () => {
  const card = readFileSync('src/renderer/src/components/EffectRules.tsx', 'utf8')
  assert.match(card, /effectScopeLabel\(level, count\)/)
  assert.match(card, /Reset to inherited/)
  assert.match(readFileSync('src/renderer/src/components/ClipInspector.tsx', 'utf8'), /SELECTION_SCOPE_LABEL/)
})
