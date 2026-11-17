import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULT_SURROUND_PAN } from '../src/shared/music/surroundPan'
import { PAD_MAX_PX, PAD_MIN_PX, padKeyEdit, padSizePx } from '../src/renderer/src/components/music/SurroundPanner'
import { sliderHandledKey } from '../src/renderer/src/useShortcuts'

const front = { ...DEFAULT_SURROUND_PAN, azimuth: 0, elevation: 0 }

test('pad keys: Up/Down change elevation only on a layout with height speakers', () => {
  assert.equal(padKeyEdit('ArrowUp', false, front, false), null)
  assert.equal(padKeyEdit('ArrowDown', false, front, false), null)
  assert.deepEqual(padKeyEdit('ArrowUp', false, front, true), { elevation: 5 })
  assert.deepEqual(padKeyEdit('ArrowUp', true, front, true), { elevation: 1 })
  assert.deepEqual(padKeyEdit('ArrowLeft', false, front, false), { azimuth: 5 })
  assert.deepEqual(padKeyEdit('ArrowRight', true, front, false), { azimuth: -1 })
  assert.deepEqual(padKeyEdit('ArrowLeft', false, { ...front, azimuth: 178 }, false), { azimuth: -177 })
  assert.deepEqual(padKeyEdit('Home', false, { ...front, azimuth: 40, elevation: 30 }, true), { azimuth: 0, elevation: 0 })
  assert.equal(padKeyEdit('z', false, front, true), null)
})

test('pad size: fills the space between the min and max edge', () => {
  assert.equal(padSizePx(400, 1000), PAD_MAX_PX)
  assert.equal(padSizePx(400, 134), 134)
  assert.equal(padSizePx(90, 400), PAD_MIN_PX)
  assert.equal(padSizePx(400, Infinity), PAD_MAX_PX)
  assert.equal(padSizePx(0, 0), PAD_MAX_PX) // not laid out yet
})

test('global shortcuts skip keys a focused slider handled', () => {
  const inSlider = { closest: (s: string) => (s === '[role="slider"]' ? {} : null) }
  const plain = { closest: () => null }
  const ev = (o: Partial<{ defaultPrevented: boolean; ctrlKey: boolean; altKey: boolean; metaKey: boolean; target: unknown }>) =>
    ({ defaultPrevented: true, ctrlKey: false, altKey: false, metaKey: false, target: inSlider, ...o }) as unknown as KeyboardEvent
  assert.equal(sliderHandledKey(ev({})), true)
  assert.equal(sliderHandledKey(ev({ defaultPrevented: false })), false, 'a key the slider ignored stays with the shortcuts')
  assert.equal(sliderHandledKey(ev({ ctrlKey: true })), false, 'Ctrl+Z on a slider still undoes')
  assert.equal(sliderHandledKey(ev({ target: plain })), false)
  assert.equal(sliderHandledKey(ev({ target: null })), false)
})
