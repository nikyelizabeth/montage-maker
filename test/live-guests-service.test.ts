/** LP-guests-b: service guards, Stop clears everything, IPC replies carry no token except the single invite reply. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createGuestService, type GuestServiceDeps } from '../src/main/live/guestService'
import { CaptureStore } from '../src/main/captureStore'
import { CaptureController } from '../src/main/captureController'
import { LIVE_CHANNELS, createLiveHandlers } from '../src/main/liveIpc'

function deps(over: Partial<GuestServiceDeps> = {}): GuestServiceDeps & { state: { locked: boolean; enabled: boolean } } {
  const state = { locked: false, enabled: true }
  return {
    state,
    enabled: () => state.enabled,
    isLocked: () => state.locked,
    isHidden: () => false,
    isProtectedSource: () => false,
    ...over
  }
}

test('start refuses for each guard and opens nothing', async () => {
  const cases: [Partial<GuestServiceDeps>, string][] = [
    [{ enabled: () => false }, 'disabled'],
    [{ isHidden: async () => true }, 'hidden-profile'],
    [{ isLocked: () => true }, 'locked'],
    [{ isProtectedSource: () => true }, 'protected']
  ]
  for (const [over, reason] of cases) {
    const s = createGuestService(deps(over))
    assert.deepEqual(await s.start(true), { ok: false, reason })
    assert.equal(s.snapshot().indicator, false)
  }
  const s = createGuestService(deps())
  assert.deepEqual(await s.start(false), { ok: false, reason: 'not-user-initiated' })
  assert.equal(s.snapshot().state, 'idle')
})

test('invite returns a random token once; snapshots never contain it; accept of unknown peer refuses', async () => {
  const s = createGuestService(deps())
  await s.start(true)
  const inv = s.createInvite('audio-video')
  assert.ok(inv.ok)
  if (!inv.ok) return
  assert.match(inv.token, /^[a-f0-9]{48}$/)
  assert.equal(JSON.stringify(s.snapshot()).includes(inv.token), false)
  assert.equal(JSON.stringify(inv.snapshot).includes(inv.token), false)
  const other = s.createInvite('audio')
  assert.ok(other.ok && other.token !== inv.token)
  // No guest can redeem yet (no network/media plane), so there is no peer to accept; media-unavailable is covered in live-guests.test.ts.
  assert.deepEqual(s.accept('deadbeef'), { ok: false, reason: 'unknown-peer' })
})

test('Stop clears invites, peers and the indicator; idempotent', async () => {
  const s = createGuestService(deps())
  await s.start(true)
  s.createInvite('audio')
  assert.equal(s.snapshot().invites.length, 1)
  s.stop()
  s.stop()
  const snap = s.snapshot()
  assert.equal(snap.state, 'idle')
  assert.equal(snap.indicator, false)
  assert.equal(snap.invites.length, 0)
})

test('locking (or flag off) while running ends the session on the next call', async () => {
  const d = deps()
  const s = createGuestService(d)
  await s.start(true)
  s.createInvite('audio')
  d.state.locked = true
  assert.deepEqual(s.createInvite('audio'), { ok: false, reason: 'locked' })
  d.state.locked = false
  assert.equal(s.snapshot().state, 'idle')
  assert.equal(s.snapshot().invites.length, 0)
})

async function mkHandlers(enabled: boolean, guests = createGuestService(deps())) {
  const controller = new CaptureController(new CaptureStore(await mkdtemp(path.join(tmpdir(), 'mm-guests-')), () => ({ protected: false })))
  return { h: createLiveHandlers({ controller, enabled: () => enabled, load: async () => null, save: async () => undefined, guests }), guests }
}

test('IPC: dark refuses; untrusted callers cannot start/invite; no new channel besides live:guests-*', async () => {
  const dark = await mkHandlers(false)
  for (const ch of LIVE_CHANNELS.filter((c) => c.startsWith('live:guests-'))) await assert.rejects(Promise.resolve(dark.h[ch](null, 'x', null, true)), /not available/)
  const { h } = await mkHandlers(true)
  assert.deepEqual(await h['live:guests-start'](null, false), { ok: false, reason: 'not-user-initiated' })
  await assert.rejects(Promise.resolve(h['live:guests-invite'](null, 'audio', null, false)), /Invalid request/)
  await assert.rejects(Promise.resolve(h['live:guests-accept'](null, 'abc', false)), /Invalid request/)
  assert.equal(LIVE_CHANNELS.filter((c) => c.startsWith('live:guests-')).length, 8)
})

test('IPC: only the invite reply has a token; Live Stop ends guests', async () => {
  const { h, guests } = await mkHandlers(true)
  assert.equal(((await h['live:guests-start'](null, true)) as { ok: boolean }).ok, true)
  const inv = (await h['live:guests-invite'](null, 'audio-video', null, true)) as { ok: boolean; token: string }
  assert.equal(inv.ok, true)
  const snap = await h['live:guests-snapshot'](null)
  assert.equal(JSON.stringify(snap).includes(inv.token), false)
  assert.equal(guests.snapshot().indicator, true)
  await h['live:program-stop'](null)
  assert.equal(guests.snapshot().indicator, false)
})
