import { useSyncExternalStore } from 'react'

/**
 * Which project media item the source monitor shows (1.6.18 CE-monitors). Session only: nothing is saved but the
 * marks, which live on the media item itself (see shared/montage/sourceMarks). Null = single-monitor layout (default).
 *
 * Match frame (CE-match-frame) also keeps a pending seek and the last matched source time here so reverse match
 * can run without an undoable project edit. The SourceMonitor panel should call takePendingSourceSeek / setSourceMonitorTime
 * when mounted (follow-up if the panel does not yet).
 */
let openId: string | null = null
let pendingSeek: number | null = null
let sourceTime = 0
let lastMatched: { mediaId: string; srcT: number } | null = null
const subs = new Set<() => void>()

export const getSourceMonitorId = (): string | null => openId

export function openSourceMonitor(id: string | null): void {
  if (openId === id) return
  openId = id
  if (id === null) {
    pendingSeek = null
    sourceTime = 0
  }
  subs.forEach((fn) => fn())
}

export const closeSourceMonitor = (): void => openSourceMonitor(null)

/** Program → source: seek the source monitor video to this time once (seconds). */
export function setPendingSourceSeek(t: number): void {
  pendingSeek = Number.isFinite(t) && t >= 0 ? t : null
  subs.forEach((fn) => fn())
}

/** Source monitor consumes the pending seek (or null). */
export function takePendingSourceSeek(): number | null {
  const t = pendingSeek
  pendingSeek = null
  return t
}

export const peekPendingSourceSeek = (): number | null => pendingSeek

/** Live source-monitor playhead (seconds); session only. */
export function setSourceMonitorTime(t: number): void {
  if (!Number.isFinite(t) || t < 0) return
  if (Math.abs(sourceTime - t) < 1e-6) return
  sourceTime = t
}

export const getSourceMonitorTime = (): number => sourceTime

export function setLastMatchedSource(mediaId: string, srcT: number): void {
  lastMatched = { mediaId, srcT }
}

export const getLastMatchedSource = (): { mediaId: string; srcT: number } | null => lastMatched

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

// Bind match-frame commands after this module finishes evaluating (avoids a circular import with matchFrameApply).
queueMicrotask(() => {
  void import('./matchFrameRegister').then((m) => m.registerMatchFrameCommands())
})
