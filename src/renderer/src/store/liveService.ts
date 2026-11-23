/** Renderer service for the gated Live IPC (LIVE-scenes-sources-ui + LIVE-browser + LIVE-privacy). Views call this, never window.api directly. */
import type { ModelsResult, ModelsStatus } from '../../../shared/ai'

type LiveApi = {
  scenesLoad: () => Promise<unknown>
  scenesSave: (set: unknown, userInitiated: boolean) => Promise<unknown>
  programStart: (set: unknown, sceneId: string | undefined, userInitiated: boolean) => Promise<unknown>
  programStop: () => Promise<unknown>
  track: (frame: { rgba: Uint8Array; w: number; h: number; protected?: boolean }) => Promise<{ cx: number; cy: number } | null>
  trackStop: () => Promise<void>
  browserAuthorize: (
    set: unknown,
    sourceId: string,
    url: string,
    userInitiated: boolean,
    limits?: { width?: number; height?: number; fps?: number }
  ) => Promise<unknown>
  browserRevoke: (set: unknown, sourceId: string, userInitiated: boolean) => Promise<unknown>
  browserStatus: (sourceId?: string) => Promise<unknown>
  privacyGet: () => Promise<unknown>
  privacySet: (
    active: boolean,
    userInitiated: boolean,
    meta?: { safeSceneId?: string; currentSceneId?: string | null; reason?: string }
  ) => Promise<unknown>
  notificationsSuppress: (userInitiated: boolean) => Promise<unknown>
  notificationsRestore: (userInitiated: boolean) => Promise<unknown>
  broadcastKeyHas: (profileId: string) => Promise<unknown>
  broadcastKeySet: (profileId: string, key: string, userInitiated: boolean) => Promise<unknown>
  broadcastKeyRemove: (profileId: string, userInitiated: boolean) => Promise<unknown>
  goLive: (profile: unknown, userInitiated: boolean) => Promise<unknown>
  goLiveFrame: (rgba: Uint8Array) => Promise<unknown>
  goLiveStop: () => Promise<unknown>
  goLiveStatus: () => Promise<unknown>
  chatProviders: () => Promise<unknown>
  chatConnect: (provider: string, userInitiated: boolean) => Promise<unknown>
  chatDisconnect: (provider: string) => Promise<unknown>
  chatRevoke: (provider: string, userInitiated: boolean) => Promise<unknown>
  chatModerationSet: (m: { blockedNames: string[]; blockedWords: string[] }) => Promise<unknown>
  chatHistory: () => Promise<unknown>
  onChatEvent: (cb: (e: unknown) => void) => () => void
  setupTest: (req: unknown, userInitiated: boolean) => Promise<unknown>
  marker: (opts: unknown, userInitiated: boolean) => Promise<unknown>
  privateTest: (opts: unknown, userInitiated: boolean) => Promise<unknown>
  scheduleList: () => Promise<unknown>
  scheduleUpsert: (entry: unknown, baseRevision: number, userInitiated: boolean) => Promise<unknown>
  scheduleCancel: (id: string, userInitiated: boolean) => Promise<unknown>
  scheduleAck: () => Promise<unknown>
  onScheduleFire: (cb: (e: unknown) => void) => () => void
  guestsSnapshot: () => Promise<unknown>
  guestsStart: (userInitiated: boolean) => Promise<unknown>
  guestsStop: () => Promise<unknown>
  guestsInvite: (scope: 'audio' | 'audio-video', ttlMs: number | null, userInitiated: boolean) => Promise<unknown>
  guestsAccept: (peerId: string, userInitiated: boolean) => Promise<unknown>
  guestsDecline: (peerId: string) => Promise<unknown>
  guestsLeave: (peerId: string) => Promise<unknown>
  guestsAckNotice: (userInitiated: boolean) => Promise<unknown>
}
type ModelsApi = {
  status: () => Promise<ModelsStatus>
  download: (id: string) => Promise<ModelsResult>
}
const api = (): LiveApi => (window.api as unknown as { live: LiveApi }).live
const modelsApi = (): ModelsApi => (window.api as unknown as { models: ModelsApi }).models

export const liveService = {
  scenesLoad: (): Promise<unknown> => api().scenesLoad(),
  scenesSave: (set: unknown, userInitiated: boolean): Promise<unknown> => api().scenesSave(set, userInitiated),
  programStart: (set: unknown, sceneId: string | undefined, userInitiated: boolean): Promise<unknown> =>
    api().programStart(set, sceneId, userInitiated),
  programStop: (): Promise<unknown> => api().programStop(),
  browserAuthorize: (
    set: unknown,
    sourceId: string,
    url: string,
    userInitiated: boolean,
    limits?: { width?: number; height?: number; fps?: number }
  ): Promise<unknown> => api().browserAuthorize(set, sourceId, url, userInitiated, limits),
  browserRevoke: (set: unknown, sourceId: string, userInitiated: boolean): Promise<unknown> =>
    api().browserRevoke(set, sourceId, userInitiated),
  browserStatus: (sourceId?: string): Promise<unknown> => api().browserStatus(sourceId),
  privacyGet: (): Promise<unknown> => api().privacyGet(),
  privacySet: (
    active: boolean,
    userInitiated: boolean,
    meta?: { safeSceneId?: string; currentSceneId?: string | null; reason?: string }
  ): Promise<unknown> => api().privacySet(active, userInitiated, meta),
  notificationsSuppress: (userInitiated: boolean): Promise<unknown> => api().notificationsSuppress(userInitiated),
  notificationsRestore: (userInitiated: boolean): Promise<unknown> => api().notificationsRestore(userInitiated),
  /** Go Live (BC-stream-core). The stream key is write-only from here: the renderer can only ask whether one is saved. */
  broadcastKeyHas: (profileId: string): Promise<unknown> => api().broadcastKeyHas(profileId),
  broadcastKeySet: (profileId: string, key: string, userInitiated: boolean): Promise<unknown> => api().broadcastKeySet(profileId, key, userInitiated),
  broadcastKeyRemove: (profileId: string, userInitiated: boolean): Promise<unknown> => api().broadcastKeyRemove(profileId, userInitiated),
  goLive: (profile: unknown, userInitiated: boolean): Promise<unknown> => api().goLive(profile, userInitiated),
  goLiveFrame: (rgba: Uint8Array): Promise<unknown> => api().goLiveFrame(rgba),
  goLiveStop: (): Promise<unknown> => api().goLiveStop(),
  goLiveStatus: (): Promise<unknown> => api().goLiveStatus(),
  /** Chat/alerts (BC-chat-alerts): sanitized ChatEvent values only; no token ever reaches the renderer. */
  chatProviders: (): Promise<unknown> => api().chatProviders(),
  chatConnect: (provider: string, userInitiated: boolean): Promise<unknown> => api().chatConnect(provider, userInitiated),
  chatDisconnect: (provider: string): Promise<unknown> => api().chatDisconnect(provider),
  chatRevoke: (provider: string, userInitiated: boolean): Promise<unknown> => api().chatRevoke(provider, userInitiated),
  chatModerationSet: (m: { blockedNames: string[]; blockedWords: string[] }): Promise<unknown> => api().chatModerationSet(m),
  chatHistory: (): Promise<unknown> => api().chatHistory(),
  onChatEvent: (cb: (e: unknown) => void): (() => void) => api().onChatEvent(cb),
  /** Setup wizard connection/capacity test (LV-1). Never starts Go Live. */
  setupTest: (req: unknown, userInitiated: boolean): Promise<unknown> => api().setupTest(req, userInitiated),
  /** LV-12: local program/recording mark; optional platform mark (opt-in, fail-safe). */
  marker: (opts: unknown, userInitiated: boolean): Promise<unknown> => api().marker(opts, userInitiated),
  /** LV-13b: private/unlisted test affordance (honest unavailable when unsupported). */
  privateTest: (opts: unknown, userInitiated: boolean): Promise<unknown> => api().privateTest(opts, userInitiated),
  scheduleList: (): Promise<unknown> => api().scheduleList(),
  scheduleUpsert: (entry: unknown, baseRevision: number, userInitiated: boolean): Promise<unknown> =>
    api().scheduleUpsert(entry, baseRevision, userInitiated),
  scheduleCancel: (id: string, userInitiated: boolean): Promise<unknown> => api().scheduleCancel(id, userInitiated),
  /** Tell main this window shows LIVE + Stop, so a scheduled Go Live may fire (it never fires without it). */
  scheduleAck: (): Promise<unknown> => api().scheduleAck(),
  onScheduleFire: (cb: (e: unknown) => void): (() => void) => api().onScheduleFire(cb),
  /** Remote guests (LP-guests-b). Snapshots never carry a token; only guestsInvite returns one, once. */
  guestsSnapshot: (): Promise<unknown> => api().guestsSnapshot(),
  guestsStart: (userInitiated: boolean): Promise<unknown> => api().guestsStart(userInitiated),
  guestsStop: (): Promise<unknown> => api().guestsStop(),
  guestsInvite: (scope: 'audio' | 'audio-video', ttlMs: number | null, userInitiated: boolean): Promise<unknown> => api().guestsInvite(scope, ttlMs, userInitiated),
  guestsAccept: (peerId: string, userInitiated: boolean): Promise<unknown> => api().guestsAccept(peerId, userInitiated),
  guestsDecline: (peerId: string): Promise<unknown> => api().guestsDecline(peerId),
  guestsLeave: (peerId: string): Promise<unknown> => api().guestsLeave(peerId),
  guestsAckNotice: (userInitiated: boolean): Promise<unknown> => api().guestsAckNotice(userInitiated),
  /** Auto-framing tracker (local worker): one downscaled frame -> subject box or null. */
  track: (frame: { rgba: Uint8Array; w: number; h: number; protected?: boolean }): Promise<{ cx: number; cy: number } | null> =>
    api().track(frame),
  trackStop: (): Promise<void> => api().trackStop(),
  /** Face-model pack status for Live auto-framing (YuNet + ORT); keep IPC out of the view. */
  modelsStatus: (): Promise<ModelsStatus> => modelsApi().status(),
  modelsDownload: (id: string): Promise<ModelsResult> => modelsApi().download(id)
}
