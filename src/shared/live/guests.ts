/**
 * Live remote guests session model (LP-guests, SF-19). Pure: no I/O, no Electron, no network, no timers.
 * Dark behind `liveStudio`. Design: docs/spec/live-guests.md.
 *
 * Rules enforced here (the main-process service only wires ports to this model):
 *  - nothing starts unless the person explicitly starts it (`userInitiated`), and every refusal is a typed reason;
 *  - join tokens are memory-only: they never appear in a serialisable snapshot, a project field or a log line;
 *  - each guest is accepted individually before their media may be composited;
 *  - the recording notice must be acknowledged before the program recording may include a guest;
 *  - Stop ends every channel, clears every token and every peer in one step;
 *  - the media plane is `unavailable` until a licensed, encrypted transport is bound (never a plaintext fallback).
 */

export const GUEST_INVITE_DEFAULT_TTL_MS = 30 * 60 * 1000
export const GUEST_INVITE_MAX_TTL_MS = 4 * 60 * 60 * 1000
export const GUEST_MAX_PEERS = 8
export const GUEST_NAME_MAX = 40

export type GuestSessionState = 'idle' | 'inviting' | 'connected' | 'stopping'
export type GuestScope = 'audio' | 'audio-video'
export type GuestPeerState = 'waiting' | 'accepted' | 'declined' | 'left'
export type GuestMediaPlane = 'unavailable' | 'encrypted'

export type GuestStartRefusal = 'not-user-initiated' | 'locked' | 'protected' | 'hidden-profile' | 'already-running' | 'disabled'
export type GuestActionRefusal =
  | 'not-running'
  | 'unknown-invite'
  | 'invite-used'
  | 'bad-token'
  | 'unknown-peer'
  | 'too-many-guests'
  | 'media-unavailable'
  | 'notice-not-acknowledged'
  | 'not-accepted'

/** Serialisable invite metadata. The secret token is NOT part of it. */
export interface GuestInvite {
  id: string
  scope: GuestScope
  expiresAt: number
  createdByUser: true
  /** True after a guest redeemed it; an invite admits exactly one guest. */
  used: boolean
}

export interface GuestPeer {
  id: string
  inviteId: string
  name: string
  state: GuestPeerState
  /** Composited into the program only when accepted AND the media plane is encrypted. */
  composited: boolean
}

/** What the renderer / a log may see. Never contains tokens. */
export interface GuestSnapshot {
  state: GuestSessionState
  mediaPlane: GuestMediaPlane
  /** The visible LIVE/guest indicator is on whenever any channel could be open. */
  indicator: boolean
  recordingNotified: boolean
  invites: GuestInvite[]
  peers: GuestPeer[]
}

export interface GuestStartGuards {
  userInitiated: boolean
  locked: boolean
  /** A protected source/project is the active scene source. Guests refuse rather than copy it anywhere. */
  protectedSource: boolean
  hiddenProfile: boolean
  /** `liveStudio` flag. */
  enabled: boolean
}

/** First applicable refusal, in a fixed order (privacy gates before the explicit-start check is irrelevant: all refuse). */
export function guestStartRefusal(g: GuestStartGuards): GuestStartRefusal | null {
  if (!g.enabled) return 'disabled'
  if (g.hiddenProfile) return 'hidden-profile'
  if (g.locked) return 'locked'
  if (g.protectedSource) return 'protected'
  if (!g.userInitiated) return 'not-user-initiated'
  return null
}

export function cleanGuestName(raw: unknown): string {
  // eslint-disable-next-line no-control-regex
  const s = typeof raw === 'string' ? raw.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim() : ''
  return (s || 'Guest').slice(0, GUEST_NAME_MAX)
}

export function clampInviteTtl(ms: unknown): number {
  const n = typeof ms === 'number' && Number.isFinite(ms) ? ms : GUEST_INVITE_DEFAULT_TTL_MS
  return Math.min(GUEST_INVITE_MAX_TTL_MS, Math.max(60_000, Math.round(n)))
}

export type GuestResult<T = object> = ({ ok: true } & T) | { ok: false; reason: GuestActionRefusal }

export interface GuestModelDeps {
  now: () => number
  /** Cryptographically random id/secret source (injected: this module stays pure). */
  randomId: () => string
  randomToken: () => string
}

/**
 * Stateful pure model. Tokens live only in `tokens` (a private Map) and are deleted on use, expiry or Stop.
 */
export class GuestSessionModel {
  private st: GuestSessionState = 'idle'
  private plane: GuestMediaPlane = 'unavailable'
  private notified = false
  private invites = new Map<string, GuestInvite>()
  private tokens = new Map<string, string>()
  private peers = new Map<string, GuestPeer>()

  private readonly deps: GuestModelDeps

  constructor(deps: GuestModelDeps) {
    this.deps = deps
  }

  get state(): GuestSessionState {
    return this.st
  }

  /** Bind the media plane. Only an encrypted transport may be bound; there is no plaintext value. */
  setMediaPlane(p: GuestMediaPlane): void {
    this.plane = p
    if (p === 'unavailable') for (const peer of this.peers.values()) peer.composited = false
  }

  start(g: GuestStartGuards): { ok: true } | { ok: false; reason: GuestStartRefusal } {
    const refusal = guestStartRefusal(g)
    if (refusal) return { ok: false, reason: refusal }
    if (this.st !== 'idle') return { ok: false, reason: 'already-running' }
    this.st = 'inviting'
    return { ok: true }
  }

  /** Create a one-guest, short-lived invite. Returns the secret token once; it is never stored in a snapshot. */
  createInvite(scope: GuestScope = 'audio-video', ttlMs?: number): GuestResult<{ invite: GuestInvite; token: string }> {
    if (this.st === 'idle' || this.st === 'stopping') return { ok: false, reason: 'not-running' }
    this.expire()
    if (this.invites.size >= GUEST_MAX_PEERS) return { ok: false, reason: 'too-many-guests' }
    const invite: GuestInvite = {
      id: this.deps.randomId(),
      scope: scope === 'audio' ? 'audio' : 'audio-video',
      expiresAt: this.deps.now() + clampInviteTtl(ttlMs),
      createdByUser: true,
      used: false
    }
    const token = this.deps.randomToken()
    this.invites.set(invite.id, invite)
    this.tokens.set(invite.id, token)
    return { ok: true, invite: { ...invite }, token }
  }

  /** A guest presents an invite id + token. Creates a waiting peer; the person must still accept. */
  redeem(inviteId: string, token: string, name?: string): GuestResult<{ peer: GuestPeer }> {
    if (this.st === 'idle' || this.st === 'stopping') return { ok: false, reason: 'not-running' }
    this.expire()
    const invite = this.invites.get(inviteId)
    // An expired invite is deleted by expire(), so it reads as unknown (no hint that it once existed).
    if (!invite) return { ok: false, reason: 'unknown-invite' }
    if (invite.used) return { ok: false, reason: 'invite-used' }
    const secret = this.tokens.get(inviteId)
    if (!secret || !constantTimeEqual(secret, String(token))) return { ok: false, reason: 'bad-token' }
    invite.used = true
    this.tokens.delete(inviteId) // single use: the secret is gone the moment it is redeemed
    const peer: GuestPeer = {
      id: this.deps.randomId(),
      inviteId,
      name: cleanGuestName(name),
      state: 'waiting',
      composited: false
    }
    this.peers.set(peer.id, peer)
    return { ok: true, peer: { ...peer } }
  }

  /** Per-guest accept. Media is composited only when accepted AND an encrypted plane is bound. */
  accept(peerId: string): GuestResult<{ peer: GuestPeer }> {
    const peer = this.peers.get(peerId)
    if (this.st === 'idle' || this.st === 'stopping') return { ok: false, reason: 'not-running' }
    if (!peer || peer.state === 'left') return { ok: false, reason: 'unknown-peer' }
    if (this.plane !== 'encrypted') return { ok: false, reason: 'media-unavailable' }
    peer.state = 'accepted'
    peer.composited = true
    this.st = 'connected'
    return { ok: true, peer: { ...peer } }
  }

  decline(peerId: string): GuestResult {
    const peer = this.peers.get(peerId)
    if (!peer) return { ok: false, reason: 'unknown-peer' }
    peer.state = 'declined'
    peer.composited = false
    return { ok: true }
  }

  leave(peerId: string): GuestResult {
    const peer = this.peers.get(peerId)
    if (!peer) return { ok: false, reason: 'unknown-peer' }
    peer.state = 'left'
    peer.composited = false
    if (![...this.peers.values()].some((p) => p.state === 'accepted') && this.st === 'connected') this.st = 'inviting'
    return { ok: true }
  }

  acknowledgeRecordingNotice(): void {
    this.notified = true
  }

  /** The program recording may include guests only after the notice was acknowledged, and only for accepted guests. */
  programRecordingMayInclude(peerId: string): GuestResult {
    const peer = this.peers.get(peerId)
    if (!peer) return { ok: false, reason: 'unknown-peer' }
    if (peer.state !== 'accepted') return { ok: false, reason: 'not-accepted' }
    if (!this.notified) return { ok: false, reason: 'notice-not-acknowledged' }
    return { ok: true }
  }

  /** One-click Stop: every channel, token, invite and peer is gone. Safe to call at any time (idempotent). */
  stop(): void {
    this.st = 'stopping'
    this.tokens.clear()
    this.invites.clear()
    this.peers.clear()
    this.notified = false
    this.st = 'idle'
  }

  /** Drop expired, unredeemed invites and their secrets. */
  expire(): void {
    const t = this.deps.now()
    for (const [id, inv] of this.invites) {
      if (!inv.used && inv.expiresAt <= t) {
        this.invites.delete(id)
        this.tokens.delete(id)
      }
    }
  }

  snapshot(): GuestSnapshot {
    this.expire()
    return {
      state: this.st,
      mediaPlane: this.plane,
      indicator: this.st !== 'idle',
      recordingNotified: this.notified,
      invites: [...this.invites.values()].map((i) => ({ ...i })),
      peers: [...this.peers.values()].map((p) => ({ ...p }))
    }
  }
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return d === 0
}
