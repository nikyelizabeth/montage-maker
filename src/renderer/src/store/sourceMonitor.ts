import { useSyncExternalStore } from 'react'

/**
 * Which project media item the source monitor shows (1.6.18 CE-monitors). Session only: nothing is saved but the
 * marks, which live on the media item itself (see shared/montage/sourceMarks). Null = single-monitor layout (default).
 *
 * Match frame (CE-match-frame) also keeps a pending seek and the last matched source time here so reverse match
 * can run without an undoable project edit. SourceMonitor calls takePendingSourceSeek / setSourceMonitorTime.
 */
let openId: string | null = null
let pendingSeek: number | null = null
let sourceTime = 0
let lastMatched: { mediaId: string; srcT: number } | null = null
const subs = new Set<() => void>()

const notify = (): void => {
  subs.forEach((fn) => fn())
}

/** Subscribe to open-id / pending-seek changes (SourceMonitor consumes pending seeks). */
export function subscribeSourceMonitor(fn: () => void): () => void {
  subs.add(fn)
  return () => void subs.delete(fn)
}

export const getSourceMonitorId = (): string | null => openId

export function openSourceMonitor(id: string | null): void {
  if (openId === id) return
  openId = id
  if (id === null) {
    pendingSeek = null
    sourceTime = 0
  }
  notify()
}

export const closeSourceMonitor = (): void => openSourceMonitor(null)

/** Program → source: seek the source monitor video to this time once (seconds). */
export function setPendingSourceSeek(t: number): void {
  pendingSeek = Number.isFinite(t) && t >= 0 ? t : null
  notify()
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
  return useSyncExternalStore(subscribeSourceMonitor, getSourceMonitorId, getSourceMonitorId)
}

// Bind match-frame commands after this module finishes evaluating (avoids a circular import with matchFrameApply).
queueMicrotask(() => {
  void import('./matchFrameRegister').then((m) => m.registerMatchFrameCommands())
  void import('./matchFrameApply').then((m) => {
    // Non-renderer hosts (unit tests under node) have no window: skip the harness hook.
    if (typeof window === 'undefined') return
    ;(window as unknown as { __mmSourceMonitor?: unknown }).__mmSourceMonitor = {
      peek: peekPendingSourceSeek,
      time: getSourceMonitorTime,
      last: getLastMatchedSource,
      id: getSourceMonitorId,
      match: m.applyMatchFrame,
      reverse: m.applyReverseMatchFrame
    }
  })
})
