/**
 * FX-preset-browser: pure filter/preview + provider hooks (no DOM).
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  allFxPresetProviders,
  availableFxPresetProviders,
  filterFxBrowserItems,
  fxKindLabel,
  fxPresetPreviewText,
  type FxBrowserItem
} from '../src/renderer/src/store/fxPresetBrowser'
import type { FxPreset } from '../src/shared/montage/fxPresets'

const stack: FxPreset = {
  id: 'fx_stack_1',
  name: 'Warm punch',
  kind: 'effectStack',
  version: 1,
  steps: [
    { name: 'warm', strength: 0.8 },
    { name: 'colorBoost', strength: 0.4 }
  ]
}

const tx: FxPreset = {
  id: 'fx_tx_1',
  name: 'Soft cuts',
  kind: 'transitionSet',
  version: 1,
  options: [
    { kind: 'dissolve', duration: 0.5 },
    { kind: 'fade', duration: 0.4 }
  ]
}

const look: FxPreset = {
  id: 'fx_look_1',
  name: 'Grade look',
  kind: 'look',
  version: 1,
  parts: { correction: true, curves: false, wheels: false, lut: true, effects: false },
  grade: {
    version: 1,
    workingSpace: 'display-srgb',
    adjustments: {
      exposure: 0.1,
      contrast: 0,
      highlights: 0,
      shadows: 0,
      whites: 0,
      blacks: 0,
      temperature: 0,
      tint: 0,
      saturation: 0,
      vibrance: 0
    }
  }
}

function item(preset: FxPreset, extra: Partial<FxBrowserItem> = {}): FxBrowserItem {
  return {
    id: preset.id,
    name: preset.name,
    kind: preset.kind,
    providerId: 'w1',
    preset,
    favourite: false,
    tags: [],
    ...extra
  }
}

describe('fxPresetBrowser filter + preview', () => {
  it('labels kinds', () => {
    assert.equal(fxKindLabel('effectStack'), 'Effect stack')
    assert.equal(fxKindLabel('transitionSet'), 'Transitions')
    assert.equal(fxKindLabel('look'), 'Look')
  })

  it('builds preview text without media paths', () => {
    const warm = fxPresetPreviewText(stack)
    assert.match(warm, /Warm/)
    assert.match(warm, /Color boost/)
    const t = fxPresetPreviewText(tx)
    assert.match(t, /Cross-dissolve/)
    assert.match(t, /Fade/)
    const l = fxPresetPreviewText(look)
    assert.match(l, /Colour/)
    assert.match(l, /LUT/)
    assert.doesNotMatch(warm, /[A-Za-z]:\\/)
  })

  it('filters by category, favourites, query and tags', () => {
    const items = [
      item(stack, { favourite: true, tags: ['film', 'warm'] }),
      item(tx),
      item(look, { tags: ['grade'] })
    ]
    assert.equal(filterFxBrowserItems(items, { query: '', category: 'all' }).length, 3)
    assert.equal(filterFxBrowserItems(items, { query: '', category: 'effectStack' }).length, 1)
    assert.equal(filterFxBrowserItems(items, { query: '', category: 'favourites' }).length, 1)
    assert.equal(filterFxBrowserItems(items, { query: 'dissolve', category: 'all' }).length, 1)
    assert.equal(filterFxBrowserItems(items, { query: 'film', category: 'all' }).length, 1)
    assert.equal(filterFxBrowserItems(items, { query: '', category: 'all', tag: 'grade' }).length, 1)
    assert.equal(filterFxBrowserItems(items, { query: 'nope', category: 'all' }).length, 0)
  })
})

describe('fxPresetBrowser providers', () => {
  it('registers W1 as available and Image/Live as hooks only', () => {
    const all = allFxPresetProviders()
    const ids = all.map((p) => p.id)
    assert.ok(ids.includes('w1'))
    assert.ok(ids.includes('image'))
    assert.ok(ids.includes('live'))
    const avail = availableFxPresetProviders()
    assert.ok(avail.some((p) => p.id === 'w1'))
    assert.ok(!avail.some((p) => p.id === 'image'))
    assert.ok(!avail.some((p) => p.id === 'live'))
    assert.ok(!ids.includes('particles'))
    assert.ok(!ids.includes('brandKit'))
  })
})
