import { test } from 'node:test'
import assert from 'node:assert/strict'
import { instrumentPickerLabel, slotReasonText, slotStateText } from '../src/shared/plugins/slotPlan'
import { PLUGIN_SLOT_REASONS, PLUGIN_SLOT_STATES } from '../src/shared/plugins/pluginSlotProtocol'

// UIREVIEW-DAW-E3b M1: the Instrument picker never says "Playing"; only a running slot is "Current"
test('instrument picker label follows the runtime state, never "Playing"', () => {
  for (const state of PLUGIN_SLOT_STATES) {
    for (const forcedBypass of [false, true]) {
      for (const bypass of [false, true]) {
        const t = instrumentPickerLabel('Stub', bypass, { state, forcedBypass })
        assert.doesNotMatch(t, /Playing/)
        const running = !bypass && !forcedBypass && (state === 'ready' || state === 'restarted')
        assert.equal(t.startsWith('Current: '), running, `${state} ${forcedBypass} ${bypass}: ${t}`)
      }
    }
  }
  assert.equal(instrumentPickerLabel('Stub', false, { state: 'refused', forcedBypass: false }), 'Stub (not running)')
  assert.equal(instrumentPickerLabel('Stub', false, { state: 'ready', forcedBypass: false }), 'Current: Stub')
  assert.equal(instrumentPickerLabel('Stub', false, undefined), 'Stub (not running)')
  assert.equal(instrumentPickerLabel('Stub', true, undefined), 'Stub (bypassed)')
  assert.equal(instrumentPickerLabel(null, false, undefined), 'Built-in synth (choose a plugin)')
})

// UIREVIEW-DAW-E3b M2: refusal texts are plain words; no raw reason code reaches the user text
test('refusal texts never show the raw reason code', () => {
  assert.equal(slotStateText('Stub', 'refused', 'launch-failed', true, true), 'Stub could not start. The plugin host could not start. The track is silent.')
  for (const reason of PLUGIN_SLOT_REASONS) {
    for (const state of ['refused', 'crashed', 'unavailable']) {
      const t = slotStateText('Stub', state, reason, true, false) ?? ''
      assert.ok(!t.includes(reason) || reason === 'crashed' || reason === 'stopped', `${state}/${reason}: ${t}`)
      assert.doesNotMatch(t, /\(|-failed|-refused|bad-/)
    }
    assert.doesNotMatch(slotReasonText(reason), /plugin host reported a problem/, reason)
  }
  assert.equal(slotReasonText('something-new'), 'The plugin host reported a problem.')
  assert.equal(slotReasonText('__proto__'), 'The plugin host reported a problem.')
})
