import { useCallback, useEffect, useState } from 'react'
import { Badge, Button, Section } from '../../ui'
import { liveService } from '../../store/liveService'
import type { GuestSnapshot, GuestStartRefusal } from '../../../../shared/live/guests'

/**
 * Live remote guests panel (LP-guests-b; dark behind `liveStudio`). Presentational `GuestsPanel` + a thin container.
 * Guests start only when the person presses Start guests. The media plane is not available in this build, so the panel says
 * so and Accept is disabled: nothing is composited or recorded. Names render as text nodes. An invite code is shown once
 * in component state only and is never stored, logged or put in a project.
 */
const REFUSAL_TEXT: Record<GuestStartRefusal, string> = {
  'not-user-initiated': 'Press Start guests to begin.',
  locked: 'Unlock the app to start guests.',
  protected: 'Guests cannot start while a protected source is on screen.',
  'hidden-profile': 'Guests are not available for this profile.',
  'already-running': 'Guests are already running.',
  disabled: 'Guests are not available.'
}

export interface GuestsPanelProps {
  snapshot: GuestSnapshot | null
  /** One-time invite code (id + token) for the invite just created; null when none. */
  invite: string | null
  notice: string | null
  onStart: () => void
  onStop: () => void
  onInvite: (scope: 'audio' | 'audio-video') => void
  onCopyInvite: () => void
  onAccept: (peerId: string) => void
  onDecline: (peerId: string) => void
  onLeave: (peerId: string) => void
  onAckNotice: () => void
}

export function GuestsPanel(p: GuestsPanelProps): React.JSX.Element {
  const s = p.snapshot
  const running = !!s && s.state !== 'idle'
  const mediaOff = !s || s.mediaPlane !== 'encrypted'
  return (
    <Section title="Guests">
      <div data-testid="live-guests-panel" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2, 8px)' }}>
        <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {running ? <Badge tone="warn">GUESTS ON</Badge> : <Badge>Off</Badge>}
          {running ? (
            <Button kind="danger" onClick={p.onStop} data-testid="live-guests-stop">Stop guests</Button>
          ) : (
            <Button onClick={p.onStart} data-testid="live-guests-start">Start guests</Button>
          )}
        </div>
        {mediaOff ? <span className="ui-hint" data-testid="live-guests-media-off">Guest video is not available in this build.</span> : null}
        {p.notice ? <span className="ui-hint" role="status" data-testid="live-guests-notice">{p.notice}</span> : null}
        {running && s ? (
          <>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <Button onClick={() => p.onInvite('audio-video')} data-testid="live-guests-invite">Create invite</Button>
              <Button kind="ghost" onClick={() => p.onInvite('audio')} data-testid="live-guests-invite-audio">Audio-only invite</Button>
            </div>
            {p.invite ? (
              <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }} data-testid="live-guests-invite-row">
                <span className="ui-hint">Invite ready (shown once, expires soon).</span>
                <Button onClick={p.onCopyInvite} data-testid="live-guests-copy">Copy invite</Button>
              </div>
            ) : null}
            {!s.recordingNotified ? (
              <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }} data-testid="live-guests-recording-notice">
                <span className="ui-hint">A recording that includes a guest needs their knowledge. Confirm you have told guests.</span>
                <Button onClick={p.onAckNotice} data-testid="live-guests-ack">I told them</Button>
              </div>
            ) : null}
            {s.invites.length > 0 ? (
              <span className="ui-hint" data-testid="live-guests-invite-count">{s.invites.filter((i) => !i.used).length} open invite(s)</span>
            ) : null}
            {s.peers.length > 0 ? (
              <ul data-testid="live-guests-peers" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {s.peers.map((g) => (
                  <li key={g.id} data-state={g.state} className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <strong>{g.name}</strong>
                    <Badge tone={g.state === 'accepted' ? 'ok' : 'neutral'}>{g.state}</Badge>
                    {g.state === 'waiting' ? (
                      <>
                        <Button disabled={mediaOff} onClick={() => p.onAccept(g.id)} data-testid={`live-guests-accept-${g.id}`}>Accept</Button>
                        <Button kind="ghost" onClick={() => p.onDecline(g.id)} data-testid={`live-guests-decline-${g.id}`}>Decline</Button>
                      </>
                    ) : null}
                    {g.state === 'accepted' ? <Button kind="ghost" onClick={() => p.onLeave(g.id)} data-testid={`live-guests-remove-${g.id}`}>Remove</Button> : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        ) : null}
      </div>
    </Section>
  )
}

const asSnapshot = (r: unknown): GuestSnapshot | null => {
  const o = r as { snapshot?: GuestSnapshot | null } | null
  return o && o.snapshot && typeof o.snapshot === 'object' ? o.snapshot : null
}

const reasonText = (r: unknown): string => {
  const reason = (r as { reason?: string } | null)?.reason ?? ''
  if (reason === 'media-unavailable') return 'Guest video is not available in this build.'
  return REFUSAL_TEXT[reason as GuestStartRefusal] ?? 'That could not be done.'
}

/** Container: talks to main through liveService. The invite code lives in this component's state only. */
export function GuestsSection({ curtainActive = false }: { curtainActive?: boolean }): React.JSX.Element | null {
  const [snapshot, setSnapshot] = useState<GuestSnapshot | null>(null)
  const [available, setAvailable] = useState(true)
  const [invite, setInvite] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const apply = useCallback((r: unknown): boolean => {
    const ok = (r as { ok?: boolean } | null)?.ok === true
    const snap = asSnapshot(r)
    if (snap) setSnapshot(snap)
    setNotice(ok ? null : reasonText(r))
    return ok
  }, [])

  useEffect(() => {
    let alive = true
    void liveService.guestsSnapshot().then((r) => {
      const o = r as { available?: boolean } | null
      if (!alive) return
      setAvailable(o?.available !== false)
      setSnapshot(asSnapshot(r))
    }).catch(() => { if (alive) setAvailable(false) })
    return () => { alive = false }
  }, [])

  if (curtainActive || !available) return null
  const stop = (): void => {
    setInvite(null)
    void liveService.guestsStop().then(() => liveService.guestsSnapshot()).then((r) => { setSnapshot(asSnapshot(r)); setNotice(null) }).catch(() => undefined)
  }
  return (
    <GuestsPanel
      snapshot={snapshot}
      invite={invite}
      notice={notice}
      onStart={() => { void liveService.guestsStart(true).then(apply).catch(() => setNotice('That could not be done.')) }}
      onStop={stop}
      onInvite={(scope) => {
        void liveService.guestsInvite(scope, null, true).then((r) => {
          if (apply(r)) {
            const o = r as { invite?: { id?: string }; token?: string }
            setInvite(o.invite?.id && o.token ? `${o.invite.id}.${o.token}` : null)
          }
        }).catch(() => setNotice('That could not be done.'))
      }}
      onCopyInvite={() => {
        const code = invite
        if (!code) return
        void navigator.clipboard?.writeText(code).then(() => setInvite(null)).catch(() => setNotice('Could not copy the invite.'))
      }}
      onAccept={(id) => { void liveService.guestsAccept(id, true).then(apply).catch(() => undefined) }}
      onDecline={(id) => { void liveService.guestsDecline(id).then(apply).catch(() => undefined) }}
      onLeave={(id) => { void liveService.guestsLeave(id).then(apply).catch(() => undefined) }}
      onAckNotice={() => { void liveService.guestsAckNotice(true).then(apply).catch(() => undefined) }}
    />
  )
}
