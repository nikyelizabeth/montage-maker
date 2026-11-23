import test from 'node:test'
import assert from 'node:assert/strict'
import { GuestSessionModel, guestStartRefusal, cleanGuestName, clampInviteTtl, GUEST_MAX_PEERS, type GuestStartGuards } from '../src/shared/live/guests'

const ok: GuestStartGuards = { userInitiated: true, locked: false, protectedSource: false, hiddenProfile: false, enabled: true }

function make() {
  let t = 1000
  let n = 0
  const m = new GuestSessionModel({ now: () => t, randomId: () => `id${++n}`, randomToken: () => `tok-secret-${n}` })
  return { m, tick: (ms: number) => (t += ms) }
}

test('explicit start: not user-initiated refuses and nothing opens', () => {
  const { m } = make()
  assert.deepEqual(m.start({ ...ok, userInitiated: false }), { ok: false, reason: 'not-user-initiated' })
  assert.equal(m.snapshot().indicator, false)
  assert.deepEqual(m.createInvite(), { ok: false, reason: 'not-running' })
})

test('refusals: disabled, hidden profile, locked, protected (decoy gets no channel)', () => {
  assert.equal(guestStartRefusal({ ...ok, enabled: false }), 'disabled')
  assert.equal(guestStartRefusal({ ...ok, hiddenProfile: true }), 'hidden-profile')
  assert.equal(guestStartRefusal({ ...ok, locked: true }), 'locked')
  assert.equal(guestStartRefusal({ ...ok, protectedSource: true }), 'protected')
  assert.equal(guestStartRefusal(ok), null)
})

test('start shows the indicator; second start is refused', () => {
  const { m } = make()
  assert.deepEqual(m.start(ok), { ok: true })
  assert.equal(m.snapshot().indicator, true)
  assert.deepEqual(m.start(ok), { ok: false, reason: 'already-running' })
})

test('token is returned once and never appears in a snapshot', () => {
  const { m } = make()
  m.start(ok)
  const r = m.createInvite()
  assert.ok(r.ok)
  if (!r.ok) return
  assert.equal(JSON.stringify(m.snapshot()).includes(r.token), false)
  assert.equal(JSON.stringify(r.invite).includes(r.token), false)
})

test('redeem: bad token refused, good token single-use', () => {
  const { m } = make()
  m.start(ok)
  const r = m.createInvite()
  if (!r.ok) throw new Error('x')
  assert.deepEqual(m.redeem(r.invite.id, 'wrong'), { ok: false, reason: 'bad-token' })
  const j = m.redeem(r.invite.id, r.token, '  Sam<b> ')
  assert.ok(j.ok)
  if (j.ok) assert.equal(j.peer.name, 'Samb')
  assert.deepEqual(m.redeem(r.invite.id, r.token), { ok: false, reason: 'invite-used' })
})

test('invite expires and its secret is dropped', () => {
  const { m, tick } = make()
  m.start(ok)
  const r = m.createInvite('audio', 60_000)
  if (!r.ok) throw new Error('x')
  tick(61_000)
  assert.deepEqual(m.redeem(r.invite.id, r.token), { ok: false, reason: 'unknown-invite' })
  assert.equal(m.snapshot().invites.length, 0)
})

test('accept needs an encrypted media plane: honest unavailable, no plaintext fallback', () => {
  const { m } = make()
  m.start(ok)
  const r = m.createInvite()
  if (!r.ok) throw new Error('x')
  const j = m.redeem(r.invite.id, r.token)
  if (!j.ok) throw new Error('x')
  assert.deepEqual(m.accept(j.peer.id), { ok: false, reason: 'media-unavailable' })
  assert.equal(m.snapshot().peers[0]!.composited, false)
  m.setMediaPlane('encrypted')
  assert.ok(m.accept(j.peer.id).ok)
  assert.equal(m.snapshot().peers[0]!.composited, true)
  assert.equal(m.state, 'connected')
})

test('recording notice must be acknowledged before the program recording includes a guest', () => {
  const { m } = make()
  m.setMediaPlane('encrypted')
  m.start(ok)
  const r = m.createInvite()
  if (!r.ok) throw new Error('x')
  const j = m.redeem(r.invite.id, r.token)
  if (!j.ok) throw new Error('x')
  assert.deepEqual(m.programRecordingMayInclude(j.peer.id), { ok: false, reason: 'not-accepted' })
  m.accept(j.peer.id)
  assert.deepEqual(m.programRecordingMayInclude(j.peer.id), { ok: false, reason: 'notice-not-acknowledged' })
  m.acknowledgeRecordingNotice()
  assert.deepEqual(m.programRecordingMayInclude(j.peer.id), { ok: true })
})

test('decline and leave stop compositing; last leave returns to inviting', () => {
  const { m } = make()
  m.setMediaPlane('encrypted')
  m.start(ok)
  const r = m.createInvite()
  if (!r.ok) throw new Error('x')
  const j = m.redeem(r.invite.id, r.token)
  if (!j.ok) throw new Error('x')
  m.accept(j.peer.id)
  m.leave(j.peer.id)
  assert.equal(m.snapshot().peers[0]!.composited, false)
  assert.equal(m.state, 'inviting')
  assert.deepEqual(m.decline('nope'), { ok: false, reason: 'unknown-peer' })
})

test('one-click Stop clears every invite, token, peer and the notice; idempotent', () => {
  const { m } = make()
  m.setMediaPlane('encrypted')
  m.start(ok)
  const a = m.createInvite()
  const b = m.createInvite()
  if (!a.ok || !b.ok) throw new Error('x')
  const j = m.redeem(a.invite.id, a.token)
  if (!j.ok) throw new Error('x')
  m.accept(j.peer.id)
  m.acknowledgeRecordingNotice()
  m.stop()
  const s = m.snapshot()
  assert.deepEqual([s.state, s.indicator, s.invites.length, s.peers.length, s.recordingNotified], ['idle', false, 0, 0, false])
  assert.deepEqual(m.redeem(b.invite.id, b.token), { ok: false, reason: 'not-running' })
  m.stop()
  assert.equal(m.state, 'idle')
})

test('unbinding the media plane stops compositing every guest', () => {
  const { m } = make()
  m.setMediaPlane('encrypted')
  m.start(ok)
  const r = m.createInvite()
  if (!r.ok) throw new Error('x')
  const j = m.redeem(r.invite.id, r.token)
  if (!j.ok) throw new Error('x')
  m.accept(j.peer.id)
  m.setMediaPlane('unavailable')
  assert.equal(m.snapshot().peers[0]!.composited, false)
})

test('invite cap, name cleaning and ttl clamp', () => {
  const { m } = make()
  m.start(ok)
  for (let i = 0; i < GUEST_MAX_PEERS; i++) assert.ok(m.createInvite().ok)
  assert.deepEqual(m.createInvite(), { ok: false, reason: 'too-many-guests' })
  assert.equal(cleanGuestName('\u0000  '), 'Guest')
  assert.equal(cleanGuestName('x'.repeat(100)).length, 40)
  assert.equal(clampInviteTtl(1), 60_000)
  assert.equal(clampInviteTtl(1e12), 4 * 60 * 60 * 1000)
  assert.equal(clampInviteTtl(NaN), 30 * 60 * 1000)
})
