/**
 * Home hover play rules (UX-home-project-card-previews CP2).
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { HOME_HOVER_DELAY_MS, homeHoverAllowed } from '../src/shared/projectPreview'
import { HoverController } from '../src/renderer/src/hover/hoverPreview'

test('Home delay is 700 ms and controller respects delayMs', () => {
  assert.equal(HOME_HOVER_DELAY_MS, 700)
  const started: string[] = []
  const timers: { id: number; fn: () => void }[] = []
  let next = 1
  const c = new HoverController({
    setTimer: (fn, ms) => {
      assert.equal(ms, 700)
      const id = next++
      timers.push({ id, fn })
      return id
    },
    clearTimer: (id) => {
      const i = timers.findIndex((t) => t.id === id)
      if (i >= 0) timers.splice(i, 1)
    },
    delayMs: HOME_HOVER_DELAY_MS
  })
  const target = { start: () => started.push('start'), stop: () => started.push('stop') }
  c.enter(target)
  assert.deepEqual(started, [])
  timers[0]!.fn()
  assert.deepEqual(started, ['start'])
  c.stop(target)
  assert.deepEqual(started, ['start', 'stop'])
})

test('keyboard focus does not autoplay: only pointer enter uses the controller', () => {
  const card = readFileSync('src/renderer/src/components/HubRecentCard.tsx', 'utf8')
  assert.match(card, /onPointerEnter=\{onEnter\}/)
  assert.match(card, /onPointerLeave=\{onLeave\}/)
  assert.doesNotMatch(card, /onFocus=\{onEnter\}/)
})

test('stop rules: leave / blur / recording / quiet', () => {
  assert.equal(homeHoverAllowed({ pref: 'on', locked: false, kind: 'music', recording: true, quiet: false, reducedMotion: false }), false)
  assert.equal(homeHoverAllowed({ pref: 'on', locked: false, kind: 'combined', recording: false, quiet: true, reducedMotion: false }), false)
  const hover = readFileSync('src/renderer/src/hover/hoverPreview.ts', 'utf8')
  assert.match(hover, /homeHoverController/)
  assert.match(hover, /window\.addEventListener\('blur'/)
})
