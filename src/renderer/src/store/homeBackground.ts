/**
 * Home custom background IPC helpers (UI-layers: views must not call window.api directly).
 */

export type HomeBgPickResult =
  | { ok: true; cacheKey: string; source: 'computer' | 'library' }
  | { ok: false; error?: string }

export const pickHomeBackground = (source: 'computer' | 'library'): Promise<HomeBgPickResult> =>
  window.api.homeBgPick(source)

export const readHomeBackground = (cacheKey: string): Promise<string | null> => window.api.homeBgRead(cacheKey)

export const deleteHomeBackgroundCache = (cacheKey: string): Promise<void> => window.api.homeBgDelete(cacheKey)

export const clearAllHomeBackgroundCaches = (): Promise<void> => window.api.homeBgClearAll()
