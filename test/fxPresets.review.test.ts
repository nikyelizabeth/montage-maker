// FIX-REVIEW-1.6.21-ml: size caps, file re-check, prototype-key extras.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  FX_PRESET_CAPS,
  addFxPreset,
  emptyFxPresetStore,
  parseFxPreset,
  parseFxPresetFile,
  parseFxPresetStore,
  type FxEffectStackPreset,
  type FxPresetStore
} from '../src/shared/montage/fxPresets'

const stack = (id: string, extra: Record<string, unknown> = {}): FxEffectStackPreset => ({
  id,
  name: `Preset ${id}`,
  kind: 'effectStack',
  version: 1,
  steps: [{ name: 'sepia', strength: 0.5 }],
  ...extra
})

test('over-size preset refused; add refuses when the store JSON would pass the cap; store still loads', () => {
  assert.equal(parseFxPreset(stack('big', { blob: 'x'.repeat(FX_PRESET_CAPS.presetBytes) })), null)
  let store: FxPresetStore = emptyFxPresetStore()
  let refused = false
  for (let i = 0; i < FX_PRESET_CAPS.presets; i++) {
    const r = addFxPreset(store, stack(`p${i}`, { note: 'y'.repeat(60 * 1024) }))
    if (!r.ok) {
      refused = true
      break
    }
    store = r.store
  }
  assert.ok(refused, 'add must refuse before 500 x 60 KB')
  assert.ok(JSON.stringify(store).length <= FX_PRESET_CAPS.storeBytes)
  assert.ok(parseFxPresetStore(JSON.parse(JSON.stringify(store))))
})

test('file text over the cap with a small reported size is refused', () => {
  const text = JSON.stringify({ format: 'montage-fx-preset', version: 1, preset: { ...stack('a'), note: 'z'.repeat(FX_PRESET_CAPS.fileBytes) } })
  assert.equal(parseFxPresetFile(text, 10).ok, false)
})

test('__proto__ / constructor / prototype extras are dropped; the preset is otherwise accepted', () => {
  const raw = JSON.parse(
    '{"id":"a","name":"A","kind":"effectStack","version":1,"steps":[{"name":"sepia"}],"__proto__":{"x":1},"constructor":"c","prototype":"p","keep":1}'
  )
  const p = parseFxPreset(raw)
  assert.ok(p)
  assert.equal(Object.prototype.hasOwnProperty.call(p, '__proto__'), false)
  assert.equal(Object.prototype.hasOwnProperty.call(p, 'constructor'), false)
  assert.equal(Object.prototype.hasOwnProperty.call(p, 'prototype'), false)
  assert.equal(p.keep, 1)
  assert.equal(({} as Record<string, unknown>).x, undefined)
})
