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
import type { LiveCredentialStore } from './liveCredentials'
import type { LiveChatBroker } from './liveChat'
import type { SinkStatus } from './liveNetworkSink'

/** BC-stream-core: what the IPC layer needs from the network sink (the real one is `LiveNetworkSink`). */
export interface LiveBroadcastSink {
  start(profile: BroadcastProfile, key: string, userInitiated: boolean): Promise<string | null>
  stop(): Promise<void>
  pushFrame(rgba: Uint8Array): boolean
  status(): SinkStatus
  readonly active: boolean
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
  /** Clock for curtain latency (tests inject). */
  nowMs?: () => number
}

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
  'live:chat-history'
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
  const now = (): number => (d.nowMs ? d.nowMs() : Date.now())
  const chatId = (v: unknown): string => (typeof v === 'string' && /^[a-z0-9-]{1,32}$/.test(v) ? v : '')
  const strList = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 100).slice(0, 500) : []
  return {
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
      if (userInitiated !== true) return { ok: false as const, error: 'Press Go Live to start.', status: b.sink.status() }
      const bad = validateBroadcastProfile(rawProfile)
      if (bad) return { ok: false as const, error: bad, status: b.sink.status() }
      const profile = cleanBroadcastProfile(rawProfile as BroadcastProfile)
      const key = await b.credentials.get(profile.id)
      if (!key) return { ok: false as const, error: 'Enter and save the stream key first.', status: b.sink.status() }
      const err = await b.sink.start(profile, key, true)
      if (err) return { ok: false as const, error: err, status: b.sink.status() }
      liveProfile = profile
      return { ok: true as const, status: b.sink.status() }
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
      liveProfile = null
      return { status: b.sink.status() }
    },
    'live:go-live-status': async () => {
      gate()
      return { status: broadcast().sink.status() }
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
    }
  }
}
