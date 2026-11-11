// FIX-seamless-picker-to-keypad-handoff: the picker's window placement travels to the profile process (and back) so the
// next window opens in exactly the same place and state, and the old one goes only once the new one is shown.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  EDITOR_MIN,
  firstScreenDrawnScript,
  fitInto,
  parsePlacement,
  pickerWindowBounds,
  placementOf,
  profileWindowStart,
  samePlace
} from '../src/main/windowHandoff'
import {
  askPlacement,
  awaitShown,
  decodeHandoff,
  encodeHandoff,
  launchProfile,
  newHandoffName,
  parseFromName,
  pickerArgs,
  tellShown,
  type HandoffMessage,
  type LaunchDeps
} from '../src/main/launcher'
import { handingOverHtml, pickerHtml } from '../src/main/pickerPage'

const work = { x: 0, y: 0, width: 1920, height: 1040 } // 1080p with a 40 px bottom taskbar
const second = { x: 1920, y: 0, width: 1280, height: 984 }

test('picker window opens at the editor minimum size, centred in the work area (never bigger than it)', () => {
  const b = pickerWindowBounds(work)
  assert.deepEqual({ width: b.width, height: b.height }, EDITOR_MIN)
  assert.equal(b.x, (1920 - 1100) / 2)
  assert.equal(b.y, (1040 - 700) / 2)
  const small = pickerWindowBounds({ x: 0, y: 0, width: 1024, height: 728 })
  assert.deepEqual(small, { x: 0, y: 14, width: 1024, height: 700 })
})

test('profile window takes the picker window bounds exactly (± 0 px) and its maximized / fullscreen state', () => {
  const p = { x: 410, y: 170, width: 1100, height: 700, maximized: false, fullscreen: false }
  const s = profileWindowStart(p, [work, second])
  assert.ok(s)
  assert.ok(samePlace(s, p, 0))
  assert.equal(s.maximize, false)
  assert.equal(s.fullscreen, false)
  assert.equal(profileWindowStart({ ...p, maximized: true }, [work])?.maximize, true)
  const fs = profileWindowStart({ ...p, maximized: true, fullscreen: true }, [work])
  assert.equal(fs?.fullscreen, true)
  assert.equal(fs?.maximize, false, 'fullscreen wins over maximize')
})

test('placement on the second display stays there; off every display falls back to the normal start', () => {
  const p = { x: 2000, y: 100, width: 1100, height: 700, maximized: false, fullscreen: false }
  assert.ok(samePlace(profileWindowStart(p, [work, second])!, p, 0))
  assert.equal(profileWindowStart({ ...p, x: 9000 }, [work, second]), null)
})

test('a placement hanging behind the taskbar is pulled into the work area (taskbar-safe)', () => {
  const s = profileWindowStart({ x: 100, y: 600, width: 1100, height: 700, maximized: false, fullscreen: false }, [work])!
  assert.equal(s.y + s.height <= work.height, true)
  assert.deepEqual(fitInto({ x: -50, y: -50, width: 3000, height: 2000 }, work), work)
})

test('placementOf reads normal bounds when maximized/fullscreen, plain bounds otherwise', () => {
  const win = (max: boolean, full: boolean) => ({
    isMaximized: () => max,
    isFullScreen: () => full,
    getBounds: () => ({ x: -8, y: -8, width: 1936, height: 1056 }),
    getNormalBounds: () => ({ x: 410, y: 170, width: 1100, height: 700 })
  })
  assert.deepEqual(placementOf(win(true, false)), { x: 410, y: 170, width: 1100, height: 700, maximized: true, fullscreen: false })
  assert.deepEqual(placementOf(win(false, false)), { x: -8, y: -8, width: 1936, height: 1056, maximized: false, fullscreen: false })
})

test('parsePlacement refuses anything that is not six known numeric/boolean fields', () => {
  const ok = { x: 1, y: 2, width: 1100, height: 700, maximized: false, fullscreen: false }
  assert.deepEqual(parsePlacement(ok), ok)
  for (const bad of [null, [], 'x', { ...ok, x: 1.5 }, { ...ok, width: 5 }, { ...ok, maximized: 'yes' }, { ...ok, name: 'Nicole' }, { ...ok, y: 1e9 }]) {
    assert.equal(parsePlacement(bad), null, JSON.stringify(bad))
  }
})

test('hand-off message carries placement + shown pipe; a bad one makes the whole message refused', () => {
  const placement = { x: 410, y: 170, width: 1100, height: 700, maximized: true, fullscreen: false }
  const shownPipe = newHandoffName()
  const m = decodeHandoff(encodeHandoff({ placement, shownPipe, intent: 'add-account' }))
  assert.deepEqual(m, { intent: 'add-account', placement, shownPipe })
  assert.equal(decodeHandoff(JSON.stringify({ v: 1, placement: { ...placement, extra: 1 } })), null)
  assert.equal(decodeHandoff(JSON.stringify({ v: 1, shownPipe: '\\\\.\\pipe\\evil' })), null)
})

test('launchProfile passes the placement and shown pipe to a new profile process (never to a running one)', async () => {
  const sent: HandoffMessage[] = []
  const deps = (running: boolean): LaunchDeps => ({
    isRunning: async () => running,
    liveCount: async () => 0,
    cap: 4,
    deliverToRunning: async () => true,
    spawn: () => {},
    send: async (_n, msg) => (sent.push(msg), true)
  })
  const placement = { x: 1, y: 2, width: 1100, height: 700, maximized: false, fullscreen: false }
  const shownPipe = newHandoffName()
  assert.equal(await launchProfile(deps(false), { id: '0123456789abcdef' }, null, undefined, { placement, shownPipe }), 'started')
  assert.deepEqual(sent[0], { placement, shownPipe })
  assert.equal(await launchProfile(deps(true), { id: '0123456789abcdef' }, null, undefined, { placement, shownPipe }), 'reached')
  assert.equal(sent.length, 1)
})

test('picker arguments carry an optional --mm-from pipe name only (validated both ways)', () => {
  const from = newHandoffName()
  assert.deepEqual(pickerArgs(null, from), ['--mm-picker', `--mm-from=${from}`])
  assert.equal(parseFromName(pickerArgs(null, from)), from)
  assert.equal(parseFromName(['--mm-from=whatever']), null)
  assert.throws(() => pickerArgs(null, 'not-a-pipe'))
})

test('shown pipe: the holder resolves true when the other side says shown, and answers placement first', async () => {
  const name = newHandoffName()
  const placement = { x: 5, y: 6, width: 1100, height: 700, maximized: false, fullscreen: false }
  const h = awaitShown(name, 5000, placement)
  assert.equal(await h.ready, true)
  assert.deepEqual(await askPlacement(name), placement)
  assert.equal(await tellShown(name), true)
  assert.equal(await h.shown, true)
})

test('shown pipe: no answer within the time-out resolves false (the picker then goes anyway)', async () => {
  const h = awaitShown(newHandoffName(), 150)
  assert.equal(await h.ready, true)
  assert.equal(await h.shown, false)
  assert.equal(await tellShown('bad name'), false)
})

test('hand-over page: no script, name escaped, nothing about an unnamed (possibly hidden) account; error notice on the chooser', () => {
  const h = handingOverHtml({ displayName: '<b>Nicole</b>' }, '1.6.8')
  assert.doesNotMatch(h, /<script/i)
  assert.match(h, /&lt;b&gt;Nicole&lt;\/b&gt;/)
  assert.match(h, /data-picker-stage="handover"/)
  const anon = handingOverHtml(null)
  assert.doesNotMatch(anon, /class="av"|class="nm"/)
  assert.match(pickerHtml([], { offerAuto: false, notice: 'The profile could not be started.' }), /role="alert" data-picker-notice>The profile could not be started\./)
  assert.doesNotMatch(pickerHtml([], { offerAuto: false }), /data-picker-notice/)
})

test('first-screen script waits for the lock stage when locked and for any content otherwise', () => {
  assert.match(firstScreenDrawnScript(true), /\[data-login-stage\]/)
  assert.match(firstScreenDrawnScript(false), /#root > \*/)
  assert.doesNotMatch(firstScreenDrawnScript(true), /requestAnimationFrame/)
})
