/**
 * Live Studio IPC surface (LIVE-scenes-sources-ui cp1 + LIVE-browser + LIVE-privacy). Electron-free: returns a channel ->
 * handler map that `index.ts` registers through its guarded `handle` (locked app / decoy rules apply there). Dark behind
 * `enabled()`: every channel refuses while the `liveStudio` flag is off. Program record goes through `startLiveProgram`
 * over the SHARED CaptureController (no second pipeline) and never starts without `userInitiated === true`. Browser
 * sources use the restricted session broker (`liveBrowser`); the renderer never names a path: the scene set lives in the
 * profile folder. Privacy curtain state is mirrored here so program start/stop can suppress/restore notifications.
 */
import type { CaptureController } from './captureController'
import type { LiveBrowserBroker } from './liveBrowser'
import { startLiveProgram } from './liveRecord'
import {
  activatePrivacyCurtain,
  deactivatePrivacyCurtain,
  failClosedPrivacyCurtain,
  idlePrivacyCurtain,
  livePrivacySafeSlateRgba,
  type LivePrivacyCurtainReason,
  type LivePrivacyCurtainState
} from '../shared/live/privacyCurtain'
import type { NotificationSuppressAdapter } from '../shared/live/notificationsSuppress'
import { cleanLiveSources, validateLiveSceneSet, type LiveSceneSet } from '../shared/live/scene'
import { setBrowserSourceUrl, removeSource } from '../shared/live/sceneEdit'
import { cleanBroadcastProfile, validateBroadcastProfile, validateStreamKey, type BroadcastProfile } from '../shared/live/broadcastProfile'
import {
  adaptiveStatusView,
  createAdaptivePolicy,
  evaluateAdaptive,
  type AdaptivePolicyState
} from '../shared/live/adaptiveBitrate'
import type { LiveCredentialStore } from './liveCredentials'
import type { LiveChatBroker } from './liveChat'
import type { GuestService } from './live/guestService'
import type { GuestScope } from '../shared/live/guests'
import type { SinkStatus } from './liveNetworkSink'
import { LiveStreamHealth } from './liveStreamHealth'
import { runLiveSetupTest, type SetupTestRequest } from './liveSetupTest'
import type { HardwareInfo } from '../shared/perf'
import type { CapacityTier } from '../shared/live/setupRecommend'
import { resolvePrivateTestRequest, type LiveDestinationKind } from '../shared/live/platformPrivacy'
import { redactMarkerNotice, resolvePlatformMark } from '../shared/live/streamMarkers'
import {
  cancelLiveScheduleEntry,
  emptyLiveScheduleDoc,
  newLiveExecutionId,
  upsertLiveScheduleEntry,
  validateLiveScheduleEntry,
  type LiveScheduleDoc,
  type LiveScheduleEntry
} from '../shared/live/schedule'
import type { LiveScheduleHost } from './liveScheduleHost'
import type { LiveScheduleLoad, LiveScheduleSaveResult } from './liveScheduleStore'

/** BC-stream-core: what the IPC layer needs from the network sink (the real one is `LiveNetworkSink`). */
export interface LiveBroadcastSink {
  start(profile: BroadcastProfile, key: string, userInitiated: boolean): Promise<string | null>
  stop(): Promise<void>
  pushFrame(rgba: Uint8Array): boolean
  status(): SinkStatus
  readonly active: boolean
  /** BC-adaptive: soft-relaunch at a new bitrate/resolution. Omit ⇒ adaptive capability unavailable. */
  adaptEncoding?(next: { width: number; height: number; videoKbps: number }): boolean
}

export interface LiveIpcDeps {
  /** BC-stream-core: Go Live. Omit and every broadcast channel refuses. */
  broadcast?: { sink: LiveBroadcastSink; credentials: LiveCredentialStore }
  controller: CaptureController
  enabled: () => boolean
  /** Reads the stored scene set (null = none yet). Real storage lives in index.ts. */
  load: () => Promise<unknown | null>
  save: (set: LiveSceneSet) => Promise<void>
  /** LIVE-browser session broker; omit only in legacy tests (browser channels then refuse). */
  browser?: LiveBrowserBroker
  /** LIVE-privacy: OS notification quiet-mode adapter (null-device / warn path OK). */
  notifications?: NotificationSuppressAdapter
  /** BC-chat-alerts: user-started chat broker. Omit and the chat channels report no providers / refuse. */
  chat?: LiveChatBroker
  /** LP-guests-b: remote guests service. Omit and the guests channels report that guests are not available. */
  guests?: GuestService
  /** Clock for curtain latency (tests inject). */
  nowMs?: () => number
  /** BC-setup-wizard: hardware.ts snapshot for capacity tiers (omit → mid defaults in the test runner). */
  setupHardware?: () => Pick<HardwareInfo, 'logicalCores' | 'totalRamBytes' | 'tests'>
  /** BC-markers-schedule: sealed platform-mark token probe (never returns the token). */
  hasPlatformMarkToken?: (profileId: string) => boolean | Promise<boolean>
  /** BC-markers-schedule: encrypted schedule store + optional armed host. */
  schedule?: {
    load: () => Promise<LiveScheduleLoad>
    save: (doc: LiveScheduleDoc, baseRevision: number) => Promise<LiveScheduleSaveResult>
    isLocked: () => boolean
    host?: LiveScheduleHost
    /** Window id of the editor renderer (must have called live:schedule-ack to receive scheduled fires). */
    editorSenderId?: () => number | null
    /** Renderer notice/state push for scheduled fires (live:schedule-fire). */
    notifyFire?: (p: LiveScheduleFireNotice) => void
    /** Receives the gate + start used by the schedule host (index.ts wires them into LiveScheduleHost). */
    bind?: (h: LiveScheduledStarter) => void
  }
}

export interface LiveScheduleFireNotice { ok: boolean; kind: 'stream' | 'record'; notice: string | null; profile?: BroadcastProfile | null }
export interface LiveScheduledStarter {
  canFire: () => string | null
  start: (profile: BroadcastProfile) => Promise<string | null>
}
export const SCHEDULE_NEEDS_EDITOR_LIVE_NOTICE = 'Scheduled live skipped: open the editor to go live.'

type Fn = (e: unknown, ...args: unknown[]) => unknown

export const LIVE_CHANNELS = [
  'live:scenes-load',
  'live:scenes-save',
  'live:program-start',
  'live:program-stop',
  'live:browser-authorize',
  'live:browser-revoke',
  'live:browser-status',
  'live:privacy-get',
  'live:privacy-set',
  'live:notifications-suppress',
  'live:notifications-restore',
  'live:broadcast-key-has',
  'live:broadcast-key-set',
  'live:broadcast-key-remove',
  'live:go-live',
  'live:go-live-frame',
  'live:go-live-stop',
  'live:go-live-status',
  'live:chat-providers',
  'live:chat-connect',
  'live:chat-disconnect',
  'live:chat-revoke',
  'live:chat-moderation-set',
  'live:chat-history',
  'live:setup-test',
  'live:marker',
  'live:private-test',
  'live:schedule-list',
  'live:schedule-upsert',
  'live:schedule-cancel',
  'live:schedule-ack',
  'live:guests-snapshot',
  'live:guests-start',
  'live:guests-stop',
  'live:guests-invite',
  'live:guests-accept',
  'live:guests-decline',
  'live:guests-leave',
  'live:guests-ack-notice'
] as const

export const LIVE_MAX_JSON_BYTES = 256 * 1024
const NOT_AVAILABLE = 'Live Studio is not available.'

/** Empty set shown the first time: no sources, no scenes. */
export const emptyLiveSceneSet = (): LiveSceneSet => ({ sources: [], scenes: [] })

const PRIVACY_REASONS = new Set<LivePrivacyCurtainReason>([
  'hotkey',
  'command',
  'lock',
  'fail-closed',
  'stop'
])

/** Structural check on data from the renderer/disk before the model validator runs. Returns a clean copy or an error. */
export function parseLiveSceneSet(raw: unknown): { set: LiveSceneSet; error: null } | { set: null; error: string } {
  if (!raw || typeof raw !== 'object') return { set: null, error: 'Invalid scene set.' }
  const o = raw as Record<string, unknown>
  if (!Array.isArray(o['sources']) || !Array.isArray(o['scenes'])) return { set: null, error: 'Invalid scene set.' }
  let size = 0
  try { size = JSON.stringify(raw).length } catch { return { set: null, error: 'Invalid scene set.' } }
  if (size > LIVE_MAX_JSON_BYTES) return { set: null, error: 'The scene set is too large.' }
  const set = JSON.parse(JSON.stringify(raw)) as LiveSceneSet
  set.sources = cleanLiveSources(set.sources)
  const bad = validateLiveSceneSet(set)
  return bad ? { set: null, error: bad } : { set, error: null }
}

const guestPeerId = (v: unknown): string => (typeof v === 'string' && /^[a-f0-9]{1,32}$/.test(v) ? v : '')

export function createLiveHandlers(d: LiveIpcDeps): Record<(typeof LIVE_CHANNELS)[number], Fn> {
  const gate = (): void => { if (!d.enabled()) throw new Error(NOT_AVAILABLE) }
  const view = () => ({ session: d.controller.state, indicator: d.controller.indicator, captureId: d.controller.captureId })
  const browser = (): LiveBrowserBroker => {
    if (!d.browser) throw new Error('Browser sources are not available.')
    return d.browser
  }
  const notifications = (): NotificationSuppressAdapter => {
    if (!d.notifications) throw new Error('Notification quiet mode is not available.')
    return d.notifications
  }
  const broadcast = (): NonNullable<LiveIpcDeps['broadcast']> => {
    if (!d.broadcast) throw new Error('Broadcasting is not available.')
    return d.broadcast
  }
  const profileId = (v: unknown): string => (typeof v === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v) ? v : '')
  let curtain: LivePrivacyCurtainState = idlePrivacyCurtain()
  let liveProfile: BroadcastProfile | null = null
  let adaptive: AdaptivePolicyState | null = null
  const health = new LiveStreamHealth({ nowMs: () => (d.nowMs ? d.nowMs() : Date.now()) })
  const now = (): number => (d.nowMs ? d.nowMs() : Date.now())
  const chatId = (v: unknown): string => (typeof v === 'string' && /^[a-z0-9-]{1,32}$/.test(v) ? v : '')
  const strList = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 100).slice(0, 500) : []
  const withHealth = (status: SinkStatus, mode: 'tick' | 'clear' | 'sample' = 'sample') => {
    const view = mode === 'clear' ? health.clearOnAir(status) : mode === 'tick' ? health.tick(status) : health.sample(status)
    return { status, health: view, adaptive: adaptiveStatusView(adaptive) }
  }
  /** Run adaptive policy after a health sample; may soft-relaunch the encoder. Never blocks an RT/audio path. */
  const maybeAdapt = (status: SinkStatus, mode: 'tick' | 'clear' | 'sample' = 'sample') => {
    const base = withHealth(status, mode)
    if (!adaptive || !liveProfile || !d.broadcast) return base
    if (adaptive.capability !== 'available') return base
    if (status.state !== 'live') return base
    const ev = evaluateAdaptive(adaptive, base.health.snapshot, now())
    adaptive = ev.state
    if (ev.apply && typeof d.broadcast.sink.adaptEncoding === 'function') {
      const ok = d.broadcast.sink.adaptEncoding({
        width: ev.apply.width,
        height: ev.apply.height,
        videoKbps: ev.apply.videoKbps
      })
      if (ok) {
        liveProfile = {
          ...liveProfile,
          width: ev.apply.width,
          height: ev.apply.height,
          videoKbps: ev.apply.videoKbps
        }
        health.recordAdaptive(ev.fromLabel, ev.toLabel, ev.note)
      }
    }
    return withHealth(d.broadcast.sink.status(), 'sample')
  }
  /** Shared start path for live:go-live and scheduled Go Live (liveProfile, health reset, adaptive policy). */
  const startBroadcast = async (b: NonNullable<LiveIpcDeps['broadcast']>, profile: BroadcastProfile, key: string): Promise<string | null> => {
    health.resetSession()
    const err = await b.sink.start(profile, key, true)
    if (err) {
      adaptive = null
      return err
    }
    liveProfile = profile
    adaptive = createAdaptivePolicy(profile, {
      capability: typeof b.sink.adaptEncoding === 'function' ? 'available' : 'unavailable',
      unavailableReason: typeof b.sink.adaptEncoding === 'function'
        ? undefined
        : 'This encoder cannot change bitrate while live.',
      nowMs: now()
    })
    return null
  }
  // Editor renderer that confirmed it shows the LIVE indicator + Stop and listens for schedule fires.
  let ackedSender: number | null = null
  const editorAcked = (): boolean => {
    const id = d.schedule?.editorSenderId?.() ?? null
    return id !== null && ackedSender === id
  }
  d.schedule?.bind?.({
    /** Gate for LiveScheduleHost.canFire: null = allowed. */
    canFire: () => {
      if (!d.enabled()) return 'Scheduled live skipped: Live Studio is not available.'
      if (!editorAcked()) return SCHEDULE_NEEDS_EDITOR_LIVE_NOTICE
      return null
    },
    /** Scheduled Go Live through the same path as live:go-live; notifies the renderer so LIVE + Stop show. */
    start: async (raw: BroadcastProfile): Promise<string | null> => {
      if (!d.enabled()) return NOT_AVAILABLE
      if (!editorAcked()) return SCHEDULE_NEEDS_EDITOR_LIVE_NOTICE
      const b = broadcast()
      const bad = validateBroadcastProfile(raw)
      if (bad) return bad
      const profile = cleanBroadcastProfile(raw)
      const key = await b.credentials.get(profile.id)
      if (!key) return 'The stream key is missing or expired.'
      const err = await startBroadcast(b, profile, key)
      d.schedule?.notifyFire?.({ ok: !err, kind: 'stream', notice: err, profile: err ? null : profile })
      return err
    }
  })
  return {
    'live:schedule-ack': async (e) => {
      gate()
      const id = (e as { sender?: { id?: number } } | null)?.sender?.id
      ackedSender = typeof id === 'number' ? id : null
      // An entry deferred for want of an editor fires now (it stayed due and un-attempted).
      void d.schedule?.host?.tickNow()
      return { ok: true as const }
    },
    // Chat: replies carry provider id/label/connected and sanitized ChatEvent values only, never a token.
    'live:chat-providers': async () => {
      gate()
      return { providers: d.chat ? d.chat.providers() : [] }
    },
    'live:chat-connect': async (_e, provider: unknown, userInitiated: unknown) => {
      gate()
      if (userInitiated !== true) throw new Error('Invalid request.')
      if (!d.chat) return { ok: false as const, error: 'No chat service connected.' }
      const id = chatId(provider)
      if (!id) return { ok: false as const, error: 'Unknown chat provider.' }
      const err = await d.chat.connect(id)
      return err ? { ok: false as const, error: err } : { ok: true as const }
    },
    'live:chat-disconnect': async (_e, provider: unknown) => {
      gate()
      const id = chatId(provider)
      if (d.chat && id) await d.chat.disconnect(id)
      return { ok: true as const }
    },
    'live:chat-revoke': async (_e, provider: unknown, userInitiated: unknown) => {
      gate()
      if (userInitiated !== true) throw new Error('Invalid request.')
      const id = chatId(provider)
      if (d.chat && id) await d.chat.revoke(id)
      return { ok: true as const }
    },
    'live:chat-moderation-set': async (_e, raw: unknown) => {
      gate()
      const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
      d.chat?.setModeration({ blockedNames: strList(o['blockedNames']), blockedWords: strList(o['blockedWords']) })
      return { ok: true as const }
    },
    // Guests: replies carry a snapshot only (never a token), except the single live:guests-invite reply for the new invite.
    'live:guests-snapshot': async () => {
      gate()
      return { available: !!d.guests, snapshot: d.guests ? d.guests.snapshot() : null }
    },
    'live:guests-start': async (_e, userInitiated: unknown) => {
      gate()
      if (!d.guests) return { ok: false as const, reason: 'disabled' as const }
      return d.guests.start(userInitiated === true)
    },
    'live:guests-stop': async () => {
      gate()
      d.guests?.stop()
      return { ok: true as const }
    },
    'live:guests-invite': async (_e, scope: unknown, ttlMs: unknown, userInitiated: unknown) => {
      gate()
      if (userInitiated !== true) throw new Error('Invalid request.')
      if (!d.guests) return { ok: false as const, reason: 'disabled' as const }
      const s: GuestScope = scope === 'audio' ? 'audio' : 'audio-video'
      return d.guests.createInvite(s, typeof ttlMs === 'number' ? ttlMs : undefined)
    },
    'live:guests-accept': async (_e, peerId: unknown, userInitiated: unknown) => {
      gate()
      if (userInitiated !== true) throw new Error('Invalid request.')
      if (!d.guests) return { ok: false as const, reason: 'disabled' as const }
      return d.guests.accept(guestPeerId(peerId))
    },
    'live:guests-decline': async (_e, peerId: unknown) => {
      gate()
      if (!d.guests) return { ok: false as const, reason: 'disabled' as const }
      return d.guests.decline(guestPeerId(peerId))
    },
    'live:guests-leave': async (_e, peerId: unknown) => {
      gate()
      if (!d.guests) return { ok: false as const, reason: 'disabled' as const }
      return d.guests.leave(guestPeerId(peerId))
    },
    'live:guests-ack-notice': async (_e, userInitiated: unknown) => {
      gate()
      if (userInitiated !== true) throw new Error('Invalid request.')
      if (!d.guests) return { ok: false as const, reason: 'disabled' as const }
      return d.guests.acknowledgeRecordingNotice()
    },
    'live:chat-history': async () => {
      gate()
      return { events: d.chat ? [...d.chat.history()] : [] }
    },
    'live:broadcast-key-has': async (_e, id: unknown) => {
      gate()
      return { has: await broadcast().credentials.has(profileId(id)) }
    },
    'live:broadcast-key-set': async (_e, id: unknown, key: unknown, userInitiated: unknown) => {
      gate()
      if (userInitiated !== true) throw new Error('Invalid request.')
      const pid = profileId(id)
      if (!pid) return { ok: false as const, error: 'Invalid stream profile.' }
      const bad = validateStreamKey(key)
      if (bad) return { ok: false as const, error: bad }
      const err = await broadcast().credentials.set(pid, key as string)
      return err ? { ok: false as const, error: err } : { ok: true as const }
    },
    'live:broadcast-key-remove': async (_e, id: unknown, userInitiated: unknown) => {
      gate()
      if (userInitiated !== true) throw new Error('Invalid request.')
      await broadcast().credentials.remove(profileId(id))
      return { ok: true as const }
    },
    // Go Live: the only place a network connection can start. Needs a click, a typed profile and a saved key.
    'live:go-live': async (_e, rawProfile: unknown, userInitiated: unknown) => {
      gate()
      const b = broadcast()
      if (userInitiated !== true) return { ok: false as const, error: 'Press Go Live to start.', ...withHealth(b.sink.status()) }
      const bad = validateBroadcastProfile(rawProfile)
      if (bad) return { ok: false as const, error: bad, ...withHealth(b.sink.status()) }
      const profile = cleanBroadcastProfile(rawProfile as BroadcastProfile)
      const key = await b.credentials.get(profile.id)
      if (!key) return { ok: false as const, error: 'Enter and save the stream key first.', ...withHealth(b.sink.status()) }
      const err = await startBroadcast(b, profile, key)
      if (err) return { ok: false as const, error: err, ...withHealth(b.sink.status()) }
      return { ok: true as const, ...withHealth(b.sink.status()) }
    },
    // One authorized program frame (RGBA, profile size). The curtain is enforced HERE, in main: while it is up the incoming
    // bytes are never read and only the safe slate is sent (fail-closed even if the renderer stalls or is compromised).
    'live:go-live-frame': async (_e, rgba: unknown) => {
      gate()
      const b = broadcast()
      const p = liveProfile
      if (!p || !b.sink.active) return { sent: false as const }
      if (curtain.active) {
        const slate = livePrivacySafeSlateRgba(p.width, p.height)
        return { sent: b.sink.pushFrame(new Uint8Array(slate.buffer, slate.byteOffset, slate.byteLength)), curtain: true as const }
      }
      if (!(rgba instanceof Uint8Array) && !(rgba instanceof ArrayBuffer)) return { sent: false as const }
      return { sent: b.sink.pushFrame(rgba instanceof Uint8Array ? rgba : new Uint8Array(rgba)), curtain: false as const }
    },
    // One-click Stop for the broadcast only: the local recording is untouched.
    'live:go-live-stop': async () => {
      gate()
      const b = broadcast()
      await b.sink.stop()
      d.guests?.stop()
      liveProfile = null
      adaptive = null
      return withHealth(b.sink.status(), 'clear')
    },
    'live:go-live-status': async () => {
      gate()
      return maybeAdapt(broadcast().sink.status(), 'sample')
    },
    // Setup wizard connection / capacity test (LV-1). User-initiated only. Never calls sink.start / Go Live.
    'live:setup-test': async (_e, raw: unknown, userInitiated: unknown) => {
      gate()
      if (userInitiated !== true) return { ok: false as const, error: 'Press Test connection to run the check.', wentLive: false as const }
      if (d.broadcast?.sink.active) {
        return { ok: false as const, error: 'Stop the broadcast before running the setup test.', wentLive: false as const }
      }
      const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
      const simulateTier = o['simulateTier']
      const req: SetupTestRequest = {
        serverUrl: typeof o['serverUrl'] === 'string' ? o['serverUrl'] : undefined,
        simulate: o['simulate'] === true,
        simulateTier: simulateTier === 'low' || simulateTier === 'mid' || simulateTier === 'high' ? (simulateTier as CapacityTier) : undefined,
        hardware: d.setupHardware ? d.setupHardware() : null
      }
      return runLiveSetupTest(req)
    },
    'live:scenes-load': async () => {
      gate()
      const stored = await d.load()
      if (stored === null || stored === undefined) return emptyLiveSceneSet()
      const parsed = parseLiveSceneSet(stored)
      // A damaged file never blocks Live: start empty, leave the file for the person to recover.
      return parsed.set ?? emptyLiveSceneSet()
    },
    'live:scenes-save': async (_e, raw: unknown, userInitiated: unknown) => {
      gate()
      if (userInitiated !== true) throw new Error('Invalid request.')
      const parsed = parseLiveSceneSet(raw)
      if (parsed.error !== null) return { ok: false as const, error: parsed.error }
      await d.save(parsed.set)
      return { ok: true as const }
    },
    'live:program-start': async (_e, raw: unknown, sceneId: unknown, userInitiated: unknown) => {
      gate()
      if (userInitiated !== true) return { ...view(), error: 'Start the program with the Record button.' }
      const parsed = parseLiveSceneSet(raw)
      if (parsed.error !== null) return { ...view(), error: parsed.error }
      // Curtain on: record the safe scene id when present so capture never targets a sensitive layout by id.
      const sid =
        curtain.active && curtain.safeSceneId
          ? curtain.safeSceneId
          : typeof sceneId === 'string'
            ? sceneId
            : undefined
      const r = await startLiveProgram(d.controller, parsed.set, true, { enabled: d.enabled }, sid)
      let notificationWarning: string | undefined
      if (r.error === null && d.notifications) {
        const n = await d.notifications.suppress()
        if (n.warning) notificationWarning = n.warning
      }
      return { ...view(), error: r.error, privacy: curtain, notificationWarning }
    },
    'live:program-stop': async () => {
      gate()
      d.guests?.stop()
      const journal = await d.controller.stop()
      let notificationRestore: unknown
      if (d.notifications) notificationRestore = await d.notifications.restore()
      return { ...view(), journal, privacy: curtain, notificationRestore }
    },
    'live:browser-authorize': async (_e, rawSet: unknown, sourceId: unknown, url: unknown, userInitiated: unknown, limits: unknown) => {
      gate()
      const parsed = parseLiveSceneSet(rawSet)
      if (parsed.error !== null) return { ok: false as const, error: parsed.error, set: null }
      const id = typeof sourceId === 'string' ? sourceId : ''
      const src = parsed.set.sources.find((s) => s.id === id)
      if (!src || src.kind !== 'browser') return { ok: false as const, error: 'Pick a browser source first.', set: null }
      const lim =
        limits && typeof limits === 'object'
          ? (limits as { width?: number; height?: number; fps?: number })
          : undefined
      const r = await browser().authorize(id, typeof url === 'string' ? url : '', userInitiated === true, lim)
      if (!r.ok) return { ok: false as const, error: r.error, set: null }
      const next = setBrowserSourceUrl(parsed.set, id, r.url)
      if (next.error) return { ok: false as const, error: next.error, set: null }
      await d.save(next.set)
      return { ok: true as const, url: r.url, partition: r.partition, set: next.set }
    },
    'live:browser-revoke': async (_e, rawSet: unknown, sourceId: unknown, userInitiated: unknown) => {
      gate()
      const parsed = parseLiveSceneSet(rawSet)
      if (parsed.error !== null) return { ok: false as const, error: parsed.error, set: null }
      const id = typeof sourceId === 'string' ? sourceId : ''
      const rev = await browser().revoke(id, userInitiated === true)
      if (!rev.ok) return { ok: false as const, error: rev.error, set: null }
      const next = removeSource(parsed.set, id)
      if (next.error) {
        // Source already gone from the set: still ok (partition cleared).
        await d.save(parsed.set)
        return { ok: true as const, set: parsed.set }
      }
      await d.save(next.set)
      return { ok: true as const, set: next.set }
    },
    'live:browser-status': async (_e, sourceId: unknown) => {
      gate()
      return browser().status(typeof sourceId === 'string' ? sourceId : undefined)
    },
    'live:privacy-get': async () => {
      gate()
      return { privacy: curtain }
    },
    'live:privacy-set': async (
      _e,
      active: unknown,
      userInitiated: unknown,
      meta: unknown
    ) => {
      gate()
      if (userInitiated !== true) throw new Error('Invalid request.')
      const m = meta && typeof meta === 'object' ? (meta as Record<string, unknown>) : {}
      const safeSceneId = typeof m['safeSceneId'] === 'string' ? m['safeSceneId'] : 'live-privacy-safe'
      const currentSceneId = typeof m['currentSceneId'] === 'string' ? m['currentSceneId'] : null
      const reasonRaw = typeof m['reason'] === 'string' ? m['reason'] : 'command'
      const reason: LivePrivacyCurtainReason = PRIVACY_REASONS.has(reasonRaw as LivePrivacyCurtainReason)
        ? (reasonRaw as LivePrivacyCurtainReason)
        : 'command'
      if (active === true) {
        curtain =
          reason === 'fail-closed' || reason === 'lock'
            ? failClosedPrivacyCurtain(curtain, { nowMs: now(), safeSceneId })
            : activatePrivacyCurtain(curtain, {
                nowMs: now(),
                currentSceneId,
                safeSceneId,
                reason
              })
      } else {
        curtain = deactivatePrivacyCurtain(curtain)
      }
      return { privacy: curtain }
    },
    'live:notifications-suppress': async (_e, userInitiated: unknown) => {
      gate()
      if (userInitiated !== true) throw new Error('Invalid request.')
      return notifications().suppress()
    },
    'live:notifications-restore': async (_e, userInitiated: unknown) => {
      gate()
      if (userInitiated !== true) throw new Error('Invalid request.')
      return notifications().restore()
    },
    // LV-12: local mark via shared CaptureController; platform mark opt-in fails safe without a token.
    'live:marker': async (_e, raw: unknown, userInitiated: unknown) => {
      gate()
      if (userInitiated !== true) return { ok: false as const, error: 'Press Marker to add a mark.' }
      const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
      const name = typeof o['name'] === 'string' ? o['name'] : undefined
      const platformMark = o['platformMark'] === true
      const markProfile = profileId(o['profileId'])
      const local = await d.controller.addMarker({ name, color: typeof o['color'] === 'string' ? o['color'] : undefined })
      if (!local.marker) {
        return { ok: false as const, error: redactMarkerNotice(local.notice ?? 'Could not add a marker.'), platform: null }
      }
      const hasToken = d.hasPlatformMarkToken ? !!(await d.hasPlatformMarkToken(markProfile || 'main')) : false
      const platform = resolvePlatformMark({
        userInitiated: true,
        platformMark,
        hasToken,
        name: local.marker.name
      })
      return {
        ok: true as const,
        marker: { id: local.marker.id, t: local.marker.t, name: local.marker.name },
        notice: local.notice,
        platform
      }
    },
    // LV-13b: private/unlisted test — honest unavailable for custom RTMP; never defaults to public.
    'live:private-test': async (_e, raw: unknown, userInitiated: unknown) => {
      gate()
      const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
      const kind = (typeof o['kind'] === 'string' ? o['kind'] : 'custom-rtmp') as LiveDestinationKind
      const r = resolvePrivateTestRequest(kind, userInitiated === true)
      if (!r.ok) return { ok: false as const, error: r.error, wentLive: false as const }
      // Supported path still does not open a network socket here — Go Live remains the send gate.
      return { ok: true as const, mode: r.mode, label: r.label, wentLive: false as const }
    },
    'live:schedule-list': async () => {
      gate()
      if (!d.schedule) return { doc: emptyLiveScheduleDoc(), state: 'unavailable' as const }
      if (d.schedule.isLocked()) return { doc: emptyLiveScheduleDoc(), state: 'locked' as const }
      const loaded = await d.schedule.load()
      if (d.schedule.host) d.schedule.host.load(loaded.doc)
      return { doc: loaded.doc, state: loaded.state, refused: 'refused' in loaded ? loaded.refused : undefined }
    },
    'live:schedule-upsert': async (_e, raw: unknown, baseRevision: unknown, userInitiated: unknown) => {
      gate()
      if (userInitiated !== true) return { ok: false as const, error: 'Choose Save schedule to store it.' }
      if (!d.schedule) return { ok: false as const, error: 'Schedules are not available.' }
      if (d.schedule.isLocked()) return { ok: false as const, error: 'Montage Mirage is locked.', refused: 'locked' as const }
      const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
      if (o['consent'] !== true) return { ok: false as const, error: 'Confirm you want this schedule to run.' }
      const entry: LiveScheduleEntry = {
        id: typeof o['id'] === 'string' ? o['id'] : `sch-${Date.now().toString(36)}`,
        executionId: typeof o['executionId'] === 'string' ? o['executionId'] : newLiveExecutionId(),
        name: typeof o['name'] === 'string' ? o['name'] : 'Scheduled',
        kind: o['kind'] === 'record' ? 'record' : 'stream',
        atMs: typeof o['atMs'] === 'number' ? o['atMs'] : 0,
        timeZone: typeof o['timeZone'] === 'string' ? o['timeZone'] : 'UTC',
        profileId: typeof o['profileId'] === 'string' ? o['profileId'] : 'main',
        serverUrl: typeof o['serverUrl'] === 'string' ? o['serverUrl'] : '',
        consent: true,
        missedRunPolicy: o['missedRunPolicy'] === 'refuse' ? 'refuse' : 'skip',
        status: 'scheduled',
        cancelled: false,
        graceMs: typeof o['graceMs'] === 'number' ? o['graceMs'] : 5 * 60 * 1000
      }
      const bad = validateLiveScheduleEntry(entry)
      if (bad) return { ok: false as const, error: bad }
      const loaded = await d.schedule.load()
      if (loaded.state === 'locked') return { ok: false as const, error: 'Montage Mirage is locked.', refused: 'locked' as const }
      if ('refused' in loaded && loaded.refused) {
        return { ok: false as const, error: 'A newer schedule format is on disk.', refused: 'newer-format' as const }
      }
      const base = typeof baseRevision === 'number' && Number.isInteger(baseRevision) ? baseRevision : loaded.doc.revision
      const next = upsertLiveScheduleEntry(loaded.doc, entry, d.nowMs ? d.nowMs() : Date.now())
      if ('error' in next) return { ok: false as const, error: next.error }
      const saved = await d.schedule.save(next, base)
      if (!saved.ok) return { ok: false as const, error: saved.error, refused: saved.refused }
      d.schedule.host?.load(saved.doc)
      return { ok: true as const, doc: saved.doc }
    },
    'live:schedule-cancel': async (_e, id: unknown, userInitiated: unknown) => {
      gate()
      if (userInitiated !== true) return { ok: false as const, error: 'Choose Cancel schedule.' }
      if (!d.schedule) return { ok: false as const, error: 'Schedules are not available.' }
      if (d.schedule.isLocked()) return { ok: false as const, error: 'Montage Mirage is locked.', refused: 'locked' as const }
      const sid = typeof id === 'string' ? id : ''
      if (!sid) return { ok: false as const, error: 'Pick a schedule to cancel.' }
      if (d.schedule.host) {
        const doc = d.schedule.host.cancel(sid)
        const saved = await d.schedule.save(doc, doc.revision - 1)
        if (!saved.ok) return { ok: false as const, error: saved.error, refused: saved.refused }
        return { ok: true as const, doc: saved.doc }
      }
      const loaded = await d.schedule.load()
      const entry = loaded.doc.entries.find((e) => e.id === sid)
      if (!entry) return { ok: false as const, error: 'That schedule was not found.' }
      const next: LiveScheduleDoc = {
        ...loaded.doc,
        revision: loaded.doc.revision + 1,
        updatedAt: d.nowMs ? d.nowMs() : Date.now(),
        entries: loaded.doc.entries.map((e) => (e.id === sid ? cancelLiveScheduleEntry(e) : e))
      }
      const saved = await d.schedule.save(next, loaded.doc.revision)
      if (!saved.ok) return { ok: false as const, error: saved.error, refused: saved.refused }
      return { ok: true as const, doc: saved.doc }
    }
  }
}
