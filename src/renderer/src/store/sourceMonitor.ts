import { useSyncExternalStore } from 'react'

/**
 * Which project media item the source monitor shows (1.6.18 CE-monitors). Session only: nothing is saved but the
 * marks, which live on the media item itself (see shared/montage/sourceMarks). Null = single-monitor layout (default).
 */
let openId: string | null = null
const subs = new Set<() => void>()

export const getSourceMonitorId = (): string | null => openId

export function openSourceMonitor(id: string | null): void {
  if (openId === id) return
  openId = id
  subs.forEach((fn) => fn())
}

export const closeSourceMonitor = (): void => openSourceMonitor(null)

export function useSourceMonitorId(): string | null {
  return useSyncExternalStore(
    (fn) => {
      subs.add(fn)
      return () => void subs.delete(fn)
    },
    getSourceMonitorId,
    getSourceMonitorId
  )
}
