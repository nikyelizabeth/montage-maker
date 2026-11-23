/** LP-guests-b: panel states: off, running with honest media-off note, accept disabled, notice, one-click Stop. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup as html } from 'react-dom/server'
import { GuestsPanel, type GuestsPanelProps } from '../src/renderer/src/components/live/GuestsPanel'
import type { GuestSnapshot } from '../src/shared/live/guests'

const noop = (): void => undefined
const base: GuestsPanelProps = {
  snapshot: null, invite: null, notice: null,
  onStart: noop, onStop: noop, onInvite: noop, onCopyInvite: noop, onAccept: noop, onDecline: noop, onLeave: noop, onAckNotice: noop
}
const running: GuestSnapshot = {
  state: 'inviting', mediaPlane: 'unavailable', indicator: true, recordingNotified: false,
  invites: [{ id: 'i1', scope: 'audio-video', expiresAt: 1, createdByUser: true, used: true }],
  peers: [{ id: 'p1', inviteId: 'i1', name: 'Ann <b>', state: 'waiting', composited: false }]
}

test('off: only Start is offered and the media note is honest', () => {
  const out = html(<GuestsPanel {...base} />)
  assert.ok(out.includes('live-guests-start'))
  assert.equal(out.includes('live-guests-stop'), false)
  assert.ok(out.includes('Guest video is not available in this build.'))
})

test('running: indicator, one-click Stop, invite, recording notice, accept disabled, decline works, name is text', () => {
  const out = html(<GuestsPanel {...base} snapshot={running} invite="x.y" />)
  for (const id of ['live-guests-stop', 'live-guests-invite', 'live-guests-copy', 'live-guests-recording-notice', 'live-guests-decline-p1', 'GUESTS ON']) assert.ok(out.includes(id), id)
  assert.match(out, /live-guests-accept-p1[^>]*disabled|disabled[^>]*live-guests-accept-p1/)
  assert.equal(out.includes('<b>'), false)
  assert.ok(out.includes('Ann &lt;b&gt;'))
  assert.equal(out.includes('x.y'), false, 'invite code is never rendered into the DOM')
})

test('acknowledged notice hides the prompt; refusal notice shows', () => {
  const out = html(<GuestsPanel {...base} snapshot={{ ...running, recordingNotified: true }} notice="Unlock the app to start guests." />)
  assert.equal(out.includes('live-guests-recording-notice'), false)
  assert.ok(out.includes('Unlock the app'))
})
