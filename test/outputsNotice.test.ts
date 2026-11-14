import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nextOutputsWait, silentOutputsNotice } from '../src/renderer/src/components/music/outputsNotice'

test('FIX-DAW-G2-review #5: the silent-outputs notice is hidden while the instrument restarts', () => {
  // the host really enabled 1 of the 3 requested outputs (stale/silent state): shown
  assert.equal(silentOutputsNotice({ state: 'ready', wait: 'idle', enabled: 1, top: 2 }), true)
  assert.equal(silentOutputsNotice({ state: 'restarted', wait: 'idle', enabled: 2, top: 2 }), true)
  // restarting / starting / waiting for the host's report: hidden
  assert.equal(silentOutputsNotice({ state: 'starting', wait: 'idle', enabled: 1, top: 2 }), false)
  assert.equal(silentOutputsNotice({ state: 'pending', wait: 'idle', enabled: 1, top: 2 }), false)
  assert.equal(silentOutputsNotice({ state: 'ready', wait: 'sent', enabled: 1, top: 2 }), false)
  assert.equal(silentOutputsNotice({ state: 'ready', wait: 'restarting', enabled: 1, top: 2 }), false)
  // nothing silent: hidden
  assert.equal(silentOutputsNotice({ state: 'ready', wait: 'idle', enabled: 3, top: 2 }), false)
  assert.equal(silentOutputsNotice({ state: 'ready', wait: 'idle', enabled: undefined, top: 2 }), false)
  assert.equal(silentOutputsNotice({ state: 'ready', wait: 'idle', enabled: 1, top: 0 }), false)
  // not running (refused/crashed): the slot's own note explains it, no output notice
  assert.equal(silentOutputsNotice({ state: 'refused', wait: 'idle', enabled: 1, top: 2 }), false)
})

test('FIX-DAW-G2-review #5: the wait ends on the host report after the restart', () => {
  // tick Output 2 with the old host still ready (outputs 1): wait; restart seen; ready -> current
  let w = nextOutputsWait('sent', 'ready', 1, 1)
  assert.equal(w, 'sent', 'old ready report (e.g. a metrics notice) does not end the wait')
  w = nextOutputsWait(w, 'starting', 1, 1)
  assert.equal(w, 'restarting')
  w = nextOutputsWait(w, 'ready', 1, 1)
  assert.equal(w, 'idle', 'ready after restart: the report is current even if the plugin kept 1 output')
  // a new bus count from the host also ends the wait
  assert.equal(nextOutputsWait('sent', 'ready', 2, 1), 'idle')
  assert.equal(nextOutputsWait('idle', 'starting', 1, 1), 'idle', 'idle stays idle (state alone hides the notice)')
  assert.equal(nextOutputsWait('restarting', 'refused', 1, 1), 'restarting')
})
