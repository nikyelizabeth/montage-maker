// FIX-MX2i: pure helpers behind the Monitoring panel's talkback safety and cue status lines.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cueHints, releaseTalkOnFocusLoss } from '../src/renderer/src/store/musicMonitor'

const tb = (latch: boolean) => ({ input: 0, levelDb: 0, latch, autoDim: true, dimDb: -20, cues: [0] })

test('momentary talkback that is on is released when focus is lost', () => {
  assert.equal(releaseTalkOnFocusLoss({ talkbackOn: true, talkback: tb(false) }), true)
  assert.equal(releaseTalkOnFocusLoss({ talkbackOn: false, talkback: tb(false) }), false)
  assert.equal(releaseTalkOnFocusLoss({ talkbackOn: true, talkback: tb(true) }), false, 'a latched talkback stays on by choice')
})

test('cue status lines name the missing output and the missing inputs', () => {
  assert.deepEqual(cueHints({ outL: -1, outR: -1 }, 0), { silent: 'Not sent anywhere: choose an output', noInputs: 'Add record inputs to send them to this cue' })
  assert.deepEqual(cueHints({ outL: 2, outR: 3 }, 2), { silent: null, noInputs: null })
  assert.equal(cueHints({ outL: 2, outR: -1 }, 1).silent, 'Not sent anywhere: choose an output')
})
