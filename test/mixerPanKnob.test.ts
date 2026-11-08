import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PAN_KNOB_SWEEP_DEG, panFromDrag, panKnobAngle, panLabel, sliderKey } from '../src/shared/musicUi'

test('pan knob sweeps -135..+135 degrees, centre at 12 o’clock', () => {
  assert.equal(panKnobAngle(0), 0)
  assert.equal(panKnobAngle(-1), -PAN_KNOB_SWEEP_DEG)
  assert.equal(panKnobAngle(1), PAN_KNOB_SWEEP_DEG)
  assert.equal(panKnobAngle(0.5), PAN_KNOB_SWEEP_DEG / 2)
  assert.equal(panKnobAngle(3), PAN_KNOB_SWEEP_DEG, 'clamped above the range')
  assert.equal(panKnobAngle(-3), -PAN_KNOB_SWEEP_DEG, 'clamped below the range')
  assert.equal(panLabel(panKnobAngle(0) / PAN_KNOB_SWEEP_DEG), 'C')
})

test('drag up or right raises pan, 150 px spans the full range, fine drag is 10x finer', () => {
  assert.equal(panFromDrag(0, 150, 0, false), 1)
  assert.equal(panFromDrag(0, 0, -150, false), 1, 'dragging up raises pan')
  assert.equal(panFromDrag(0, -150, 0, false), -1)
  assert.equal(panFromDrag(0.5, 0, 0, false), 0.5, 'no movement keeps the value')
  assert.ok(Math.abs(panFromDrag(0, 15, 0, true) - 0.01) < 1e-9, 'fine: 15 px = 0.01')
  assert.equal(panFromDrag(0.9, 300, 0, false), 1, 'clamped at the right edge')
  assert.equal(panFromDrag(-0.9, -300, 0, false), -1, 'clamped at the left edge')
})

test('keyboard steps the pan value with arrows, Home/End and Page keys inside -1..1', () => {
  assert.equal(sliderKey('ArrowRight', false, 0, -1, 1, 0.02), 0.02)
  assert.equal(sliderKey('ArrowLeft', false, 0, -1, 1, 0.02), -0.02)
  assert.equal(sliderKey('ArrowUp', true, 0, -1, 1, 0.02), 0.2, 'Shift is 10x')
  assert.equal(sliderKey('Home', false, 0.3, -1, 1, 0.02), -1)
  assert.equal(sliderKey('End', false, -0.3, -1, 1, 0.02), 1)
  assert.equal(sliderKey('ArrowRight', false, 1, -1, 1, 0.02), 1, 'stops at the right edge')
  assert.equal(sliderKey('a', false, 0, -1, 1, 0.02), null, 'other keys are ignored')
})
