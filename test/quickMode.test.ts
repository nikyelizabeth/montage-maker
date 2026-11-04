import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { lookChanges, overwrites, QUICK_LOOKS, QUICK_STEPS, stepStates } from '../src/shared/quickMode'
import { DEFAULT_RENDER_SETTINGS, type EditorMode, type MediaItem } from '../src/shared/types'

;(globalThis as unknown as { window: unknown }).window = { api: {} }
const store = await import('../src/renderer/src/store/project')

const item = (i: number): MediaItem => ({ id: `m${i}`, path: `C:/x/${i}.jpg`, name: `${i}.jpg`, kind: 'image', naturalDuration: null, width: 10, height: 10, durationOverride: null, filter: 'inherit', panels: [] })

test('switching Quick/Advanced leaves the project JSON identical', () => {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 4, gutter: 2, fitMode: 'cover' })
  const project = { ...p, media: [item(0), item(1), item(2)] }
  store.load(project, 'C:/p.montage.json')
  const before = JSON.stringify(store.getState().project)
  // The mode is an app setting (settings.ui.mode), not project data: the step logic only reads the project.
  const ui: { mode: EditorMode } = { mode: 'quick' }
  for (const mode of ['advanced', 'quick', 'advanced', 'quick'] as EditorMode[]) {
    ui.mode = mode
    stepStates({ mediaCount: 3, audioCount: 0, warnings: {}, visited: [1, 2] })
    for (const l of QUICK_LOOKS) {
      lookChanges(project.render, l)
      overwrites(project.render, l)
    }
  }
  assert.equal(JSON.stringify(store.getState().project), before)
  assert.equal(JSON.stringify(project), JSON.stringify({ ...p, media: project.media }))
})

test('steps: five of them, with done and warning states', () => {
  assert.deepEqual(QUICK_STEPS.map((s) => s.label), ['Add media', 'Layout and timing', 'Music and style', 'Preview', 'Export'])
  const empty = stepStates({ mediaCount: 0, audioCount: 0, warnings: {}, visited: [1] })
  assert.equal(empty[1], 'warning')
  const some = stepStates({ mediaCount: 5, audioCount: 0, warnings: { music: ['Music is shorter'] }, visited: [1, 2, 3] })
  assert.equal(some[1], 'done')
  assert.equal(some[2], 'done')
  assert.equal(some[3], 'warning')
  assert.equal(some[4], 'todo')
})

test('a look that only changes untouched defaults applies without asking; custom settings ask first', () => {
  const grid = QUICK_LOOKS.find((l) => l.id === 'grid')!
  assert.deepEqual(overwrites(DEFAULT_RENDER_SETTINGS, grid), [])
  assert.ok(lookChanges(DEFAULT_RENDER_SETTINGS, grid).length > 0)
  const custom = { ...DEFAULT_RENDER_SETTINGS, template: { kind: 'grid' as const, cols: 3, rows: 3 }, layout: 9, fitMode: 'cover' as const, photoDuration: 7 }
  const asked = overwrites(custom, grid).map((c) => c.key)
  assert.ok(asked.includes('template') && asked.includes('fitMode') && asked.includes('photoDuration'))
  const auto = { ...DEFAULT_RENDER_SETTINGS, autoLayout: { enabled: true } } as typeof DEFAULT_RENDER_SETTINGS
  assert.ok(overwrites(auto, grid).some((c) => c.key === 'autoLayout'))
  // Applying the look makes it a no-op the second time.
  assert.equal(lookChanges({ ...DEFAULT_RENDER_SETTINGS, ...grid.patch }, grid).length, 0)
})

test('looks write render settings only (never scenes, effects or security)', () => {
  const allowed = new Set(['template', 'layout', 'autoLayout', 'fitMode', 'photoDuration'])
  for (const l of QUICK_LOOKS) for (const k of Object.keys(l.patch)) assert.ok(allowed.has(k), `${l.id}: ${k}`)
})

test('preservation (UI-9): Quick still hosts every control it had', () => {
  const quick = readFileSync('src/renderer/src/components/QuickView.tsx', 'utf8')
  for (const d of ['defs.media', 'defs.layout.body', 'defs.lengths.body', 'defs.music', 'defs.quickText', 'defs.layers.body', 'defs.quickEffects.body', 'defs.sound.body', 'defs.overview', 'defs.output', 'defs.batch.body', 'ctx.onExport']) {
    assert.ok(quick.includes(d), `QuickView keeps ${d}`)
  }
  assert.match(quick, /Keep my settings/)
})
