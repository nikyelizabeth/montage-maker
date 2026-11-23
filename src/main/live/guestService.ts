/**
 * Live guests service (LP-guests-b). Main-process wiring of the pure GuestSessionModel (src/shared/live/guests.ts).
 * Dark behind `liveStudio`. No network, no WebRTC: the media plane stays `unavailable`, so accept answers `media-unavailable`.
 * Tokens come from crypto.randomBytes, live only inside the model, and are returned once by createInvite.
 */
import { randomBytes } from 'node:crypto'
import {
  GuestSessionModel,
  type GuestScope,
  type GuestSnapshot,
  type GuestStartRefusal,
  type GuestInvite,
  type GuestActionRefusal
} from '../../shared/live/guests'

export interface GuestServiceDeps {
  /** `liveStudio` flag. */
  enabled: () => boolean
  /** App lock or decoy session. */
  isLocked: () => boolean
  /** Hidden profile (profilePrivacy.readPrivacy().hidden); may read disk. */
  isHidden: () => boolean | Promise<boolean>
  /** A protected source/project is the active scene source. */
  isProtectedSource: () => boolean
  now?: () => number
}

export type GuestStartResult = { ok: true; snapshot: GuestSnapshot } | { ok: false; reason: GuestStartRefusal }
export type GuestInviteReply =
  | { ok: true; invite: GuestInvite; token: string; snapshot: GuestSnapshot }
  | { ok: false; reason: GuestActionRefusal | 'locked' | 'disabled' }
export type GuestActionReply = { ok: true; snapshot: GuestSnapshot } | { ok: false; reason: GuestActionRefusal | 'locked' | 'disabled' }

export interface GuestService {
  start(userInitiated: boolean): Promise<GuestStartResult>
  /** Idempotent. Composed into Live Stop and Go Live Stop. */
  stop(): void
  snapshot(): GuestSnapshot
  createInvite(scope: GuestScope, ttlMs?: number): GuestInviteReply
  accept(peerId: string): GuestActionReply
  decline(peerId: string): GuestActionReply
  leave(peerId: string): GuestActionReply
  acknowledgeRecordingNotice(): GuestActionReply
}

const hex = (n: number): string => randomBytes(n).toString('hex')

export function createGuestService(d: GuestServiceDeps): GuestService {
  const model = new GuestSessionModel({
    now: d.now ?? (() => Date.now()),
    randomId: () => hex(8),
    randomToken: () => hex(24)
  })
  // Lock/decoy or flag-off while running ends everything at once (checked on every call, no timers).
  const closed = (): 'locked' | 'disabled' | null => {
    if (!d.enabled()) return 'disabled'
    if (d.isLocked()) return 'locked'
    return null
  }
  const guard = (): 'locked' | 'disabled' | null => {
    const c = closed()
    if (c) model.stop()
    return c
  }
  const act = (r: { ok: true } | { ok: false; reason: GuestActionRefusal }): GuestActionReply =>
    r.ok ? { ok: true, snapshot: model.snapshot() } : r
  return {
    async start(userInitiated) {
      const hidden = await d.isHidden()
      const r = model.start({
        userInitiated,
        locked: d.isLocked(),
        protectedSource: d.isProtectedSource(),
        hiddenProfile: hidden,
        enabled: d.enabled()
      })
      return r.ok ? { ok: true, snapshot: model.snapshot() } : r
    },
    stop: () => model.stop(),
    snapshot: () => (closed() ? (model.stop(), model.snapshot()) : model.snapshot()),
    createInvite(scope, ttlMs) {
      const c = guard()
      if (c) return { ok: false, reason: c }
      const r = model.createInvite(scope, ttlMs)
      return r.ok ? { ok: true, invite: r.invite, token: r.token, snapshot: model.snapshot() } : r
    },
    accept(peerId) {
      return guard() ? { ok: false, reason: closed() ?? 'locked' } : act(model.accept(peerId))
    },
    decline(peerId) {
      return guard() ? { ok: false, reason: closed() ?? 'locked' } : act(model.decline(peerId))
    },
    leave(peerId) {
      return guard() ? { ok: false, reason: closed() ?? 'locked' } : act(model.leave(peerId))
    },
    acknowledgeRecordingNotice() {
      const c = guard()
      if (c) return { ok: false, reason: c }
      model.acknowledgeRecordingNotice()
      return { ok: true, snapshot: model.snapshot() }
    }
  }
}
