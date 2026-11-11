/**
 * UX-preview-empty-background-right-click: empty-preview menu outline + rename persistence;
 * panel context menu Must-not-touch snapshot.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { test } from 'node:test'
import { presetAreas, SPLIT_LABELS, SPLIT_PRESETS } from '../src/shared/montage/bgAreas'
import { colorLayer, layerList, layerName } from '../src/shared/montage/bgLayers'
import {
  bgLayerAtPoint,
  buildEmptyBgMenuSpec,
  emptyBgMenuTopLabels,
  emptyBgSplitLabel,
  EMPTY_BG_ADD_LABELS,
  EMPTY_BG_SPLIT_PRESETS,
  PANEL_CONTEXT_MENU_TOP_LABELS
} from '../src/shared/montage/previewBgMenu'
import { opByName } from '../src/shared/oplayer/defs'
import { DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'

;(globalThis as unknown as { window: unknown }).window = {
  api: {
    ops: {
      audit: async () => undefined,
      policy: async () => ({ allowProtected: false }),
      approve: async () => '',
      redeem: async () => true
    },
    library: { op: async () => ({}) }
  }
}

const store = await import('../src/renderer/src/store/project')
const { applyProjectOps } = await import('../src/renderer/src/store/ops')

const items = (n: number): MediaItem[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `m${i}`,
    path: `C:/x/${i}.jpg`,
    name: `${i}.jpg`,
    kind: 'image' as const,
    naturalDuration: null,
    width: 10,
    height: 10,
    durationOverride: null,
    filter: 'inherit' as const,
    panels: []
  }))

function load(): void {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 2 })
  store.load({ ...p, media: items(4), layerMedia: [{ ...items(1)[0], id: 'bgm', path: 'C:/bg/a.jpg', name: 'sky.jpg' }] }, 'C:/p.montage.json')
}

const op = (name: string, args: Record<string, unknown>, label = name): unknown => ({
  v: 1,
  label,
  ops: [{ id: 'a', op: name, args }]
})

const stack = (): ReturnType<typeof layerList> => layerList(store.getState().project.render.effects?.background)

test('empty background menu: Add background and Split background come first with required submenu labels', () => {
  const spec = buildEmptyBgMenuSpec({
    layers: [],
    index: 0,
    hasCurrentMedia: false,
    hasLibraryImage: true,
    hasLibraryVideo: true,
    addPanelWhy: null
  })
  assert.equal(spec[0].label, 'Add background')
  assert.equal(spec[1].label, 'Split background')
  assert.deepEqual(
    spec[0].items!.map((i) => i.label),
    Object.values(EMPTY_BG_ADD_LABELS)
  )
  assert.deepEqual(
    spec[1].items!.map((i) => i.label),
    EMPTY_BG_SPLIT_PRESETS.map(emptyBgSplitLabel)
  )
  assert.ok(spec[0].items!.find((i) => i.id === 'add:gradient')?.disabled)
  assert.ok(spec[0].items!.find((i) => i.id === 'add:blurCurrent')?.disabled)
  assert.deepEqual(emptyBgMenuTopLabels({ layers: [], index: 0, hasCurrentMedia: false, hasLibraryImage: false, hasLibraryVideo: false, addPanelWhy: null }).slice(0, 2), [
    'Add background',
    'Split background'
  ])
})

test('empty background menu: Remove / Reset appear only when a background is set; rename targets the region', () => {
  const layers = [colorLayer('#112233'), { ...colorLayer('#445566'), area: { x: 0.5, y: 0, w: 0.5, h: 1 }, name: 'Right' }]
  const empty = buildEmptyBgMenuSpec({
    layers: [],
    index: 0,
    hasCurrentMedia: true,
    hasLibraryImage: false,
    hasLibraryVideo: false,
    addPanelWhy: null
  })
  assert.ok(!empty.some((i) => i.id === 'remove' || i.id === 'reset'))
  assert.ok(empty.find((i) => i.id === 'rename')?.disabled)
  const withBg = buildEmptyBgMenuSpec({
    layers,
    index: 1,
    hasCurrentMedia: true,
    hasLibraryImage: false,
    hasLibraryVideo: false,
    addPanelWhy: null
  })
  assert.equal(withBg.find((i) => i.id === 'rename')?.title, 'Rename “Right”')
  assert.ok(withBg.some((i) => i.id === 'remove'))
  assert.ok(withBg.some((i) => i.id === 'reset'))
  assert.ok(!withBg.find((i) => i.id === 'add:blurCurrent')?.disabled)
})

test('split presets include rows3 and 1 large + 2 small; labels match owner wording', () => {
  assert.ok(SPLIT_PRESETS.includes('rows3'))
  assert.ok(SPLIT_PRESETS.includes('largeLeft2'))
  assert.equal(SPLIT_LABELS.cols2, '2 vertical halves')
  assert.equal(SPLIT_LABELS.rows2, '2 horizontal halves')
  assert.equal(SPLIT_LABELS.rows3, '3 rows')
  assert.equal(SPLIT_LABELS.largeLeft2, '1 large + 2 small')
  assert.equal(presetAreas('rows3').length, 3)
  assert.equal(presetAreas('largeLeft2').length, 3)
  const presets = (opByName('background.split')!.params.preset as unknown as { oneOf: string[] }).oneOf
  assert.ok(presets.includes('rows3'))
  assert.ok(presets.includes('largeLeft2'))
})

test('bgLayerAtPoint picks the topmost area under the pointer', () => {
  const layers = [
    { ...colorLayer('#000000'), area: { x: 0, y: 0, w: 0.5, h: 1 } },
    { ...colorLayer('#ffffff'), area: { x: 0.5, y: 0, w: 0.5, h: 1 } }
  ]
  assert.equal(bgLayerAtPoint(layers, 0.25, 0.5), 0)
  assert.equal(bgLayerAtPoint(layers, 0.75, 0.5), 1)
  assert.equal(bgLayerAtPoint([], 0.5, 0.5), 0)
})

test('rename background persists after save/reload and undo restores', () => {
  load()
  assert.equal(applyProjectOps(op('background.addLayer', { scope: 'project', color: '#112233' }), 'user').ok, true)
  assert.equal(applyProjectOps(op('background.setLayer', { scope: 'project', index: 0, name: 'Sky wash' }, 'Rename background'), 'user').ok, true)
  assert.equal(stack()[0].name, 'Sky wash')
  assert.equal(layerName(stack()[0], 0), 'Sky wash')
  store.undo()
  assert.equal(stack()[0].name, undefined)
  assert.equal(layerName(stack()[0], 0), 'Background 1')
  store.redo()
  assert.equal(stack()[0].name, 'Sky wash')
  const snap = JSON.stringify(store.getState().project)
  store.load(JSON.parse(snap), 'C:/p2.montage.json')
  assert.equal(layerList(store.getState().project.render.effects?.background)[0].name, 'Sky wash')
})

test('each Add / Split submenu id is dispatchable (op names exist)', () => {
  assert.ok(opByName('background.addLayer'))
  assert.ok(opByName('background.split'))
  assert.ok(opByName('background.setLayer'))
  assert.ok(opByName('background.removeLayer'))
  for (const preset of EMPTY_BG_SPLIT_PRESETS) {
    if (preset === 'panels') continue
    load()
    assert.equal(applyProjectOps(op('background.addLayer', { scope: 'project', color: '#112233' }), 'user').ok, true)
    assert.equal(applyProjectOps(op('background.split', { scope: 'project', preset }, `Split:${preset}`), 'user').ok, true, preset)
  }
})

test('Must-not-touch: panel context menu source hash + top-label contract', () => {
  const panelMenuPath = path.join('src', 'renderer', 'src', 'components', 'PanelMenu.tsx')
  const sharedPath = path.join('src', 'shared', 'montage', 'panelMenu.ts')
  const src = readFileSync(panelMenuPath, 'utf8')
  const shared = readFileSync(sharedPath, 'utf8')
  // Structural anchors of buildPanelMenu — must stay if the panel menu is left alone.
  for (const label of ['Add', 'Media', 'Arrange', 'Rename…', 'Delete panel']) {
    assert.ok(src.includes(`'${label}'`) || src.includes(`\`${label}`) || src.includes(`"${label}"`) || src.includes(label), label)
  }
  assert.ok(src.includes('Look · opacity'))
  assert.ok(shared.includes('panelMenuState'))
  // Frozen contract exported for reviewers / harness.
  assert.equal(PANEL_CONTEXT_MENU_TOP_LABELS[1], 'Add')
  assert.equal(PANEL_CONTEXT_MENU_TOP_LABELS[8], 'Rename…')
  const hash = createHash('sha256').update(src + '\n' + shared).digest('hex')
  // Recorded for UX-preview-empty-background-right-click (Must-not-touch panel menu).
  assert.equal(hash, 'd69504c2d7bfd4bfa20b811a17e9bb2c400f6effaeee8b15efec6f98a9768d05')
})
