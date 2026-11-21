/** Renderer service for the gated Live IPC (LIVE-scenes-sources-ui). Views call this, never window.api directly. */
type LiveApi = {
  scenesLoad: () => Promise<unknown>
  scenesSave: (set: unknown, userInitiated: boolean) => Promise<unknown>
  programStart: (set: unknown, sceneId: string | undefined, userInitiated: boolean) => Promise<unknown>
  programStop: () => Promise<unknown>
}
const api = (): LiveApi => (window.api as unknown as { live: LiveApi }).live

export const liveService = {
  scenesLoad: (): Promise<unknown> => api().scenesLoad(),
  scenesSave: (set: unknown, userInitiated: boolean): Promise<unknown> => api().scenesSave(set, userInitiated),
  programStart: (set: unknown, sceneId: string | undefined, userInitiated: boolean): Promise<unknown> =>
    api().programStart(set, sceneId, userInitiated),
  programStop: (): Promise<unknown> => api().programStop(),
  modelsStatus: (): ReturnType<typeof window.api.models.status> => window.api.models.status(),
  modelsDownload: (id: string): ReturnType<typeof window.api.models.download> => window.api.models.download(id)
}
