import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  applyToWindow,
  captureForcedOff,
  captureHidden,
  resetCaptureProtection,
  setCaptureHidden,
  shouldHideFromCapture,
  type CaptureInputs
} from '../src/main/captureProtection'

const base: CaptureInputs = {
  forcedOff: false,
  hideFromCapture: true,
  hideProtectedFromCapture: false,
  locked: false,
  securitySurfaceOpen: false,
  protectedUnlocked: false
}
const d = (o: Partial<CaptureInputs>): boolean => shouldHideFromCapture({ ...base, ...o })

test('lock screen and Security settings are hidden by default; ordinary use is not', () => {
  assert.equal(d({}), false)
  assert.equal(d({ locked: true }), true)
  assert.equal(d({ securitySurfaceOpen: true }), true)
})

test('turning the option off shows them again', () => {
  assert.equal(d({ locked: true, hideFromCapture: false }), false)
  assert.equal(d({ securitySurfaceOpen: true, hideFromCapture: false }), false)
})

test('protected preview option only matters while a protected area is unlocked', () => {
  assert.equal(d({ protectedUnlocked: true }), false)
  assert.equal(d({ protectedUnlocked: true, hideProtectedFromCapture: true }), true)
  assert.equal(d({ protectedUnlocked: false, hideProtectedFromCapture: true }), false)
  // independent of the lock-screen option
  assert.equal(d({ protectedUnlocked: true, hideProtectedFromCapture: true, hideFromCapture: false }), true)
})

test('the harness override wins over everything', () => {
  assert.equal(d({ forcedOff: true, locked: true, protectedUnlocked: true, hideProtectedFromCapture: true }), false)
  const hooks = { MM_TEST_HOOKS: '1', MONTAGE_USER_DATA: 'x' }
  assert.equal(captureForcedOff(hooks, false), true)
  assert.equal(captureForcedOff(hooks, true), false, 'a packaged build ignores the environment')
  assert.equal(captureForcedOff({}, false), false)
})

test('state applies to existing and new windows, skips destroyed ones, never throws', () => {
  resetCaptureProtection()
  const calls: boolean[] = []
  const mk = (destroyed = false, throws = false) => ({
    isDestroyed: () => destroyed,
    setContentProtection: (on: boolean) => {
      if (throws) throw new Error('unsupported')
      calls.push(on)
    }
  })
  const a = mk()
  assert.equal(setCaptureHidden(true, [a, mk(true), mk(false, true)]), true)
  assert.deepEqual(calls, [true])
  assert.equal(captureHidden(), true)
  assert.equal(setCaptureHidden(true, [a]), false) // unchanged: no re-apply
  assert.deepEqual(calls, [true])
  applyToWindow(a) // a new window starts in the current state
  assert.deepEqual(calls, [true, true])
  assert.equal(setCaptureHidden(false, [a]), true)
  assert.deepEqual(calls, [true, true, false])
  resetCaptureProtection()
})
