/** Renderer service for the gated Live IPC (LIVE-scenes-sources-ui + LIVE-browser + LIVE-privacy). Views call this, never window.api directly. */
import type { ModelsResult, ModelsStatus } from '../../../shared/ai'

type LiveApi = {
  scenesLoad: () => Promise<unknown>
  scenesSave: (set: unknown, userInitiated: boolean) => Promise<unknown>
  programStart: (set: unknown, sceneId: string | undefined, userInitiated: boolean) => Promise<unknown>
  programStop: () => Promise<unknown>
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
  /** Face-model pack status for Live auto-framing (YuNet + ORT); keep IPC out of the view. */
  modelsStatus: (): Promise<ModelsStatus> => modelsApi().status(),
  modelsDownload: (id: string): Promise<ModelsResult> => modelsApi().download(id)
}
