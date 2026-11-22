import { useSyncExternalStore } from 'react'
import { requestImageHandoff } from '../../../shared/handoff'

/** "Edit in Image Studio": the path a Library / Player / Capture entry asked the Image page to open. Path only; nothing is copied or linked back. */
let pending: string | null = null
const subs = new Set<() => void>()
const emit = (): void => subs.forEach((f) => f())

/** Returns an error sentence for the caller to show, or null when the request was accepted. */
export function requestEditInImageStudio(path: unknown): string | null {
  const r = requestImageHandoff(path)
  if (!r.ok) return r.reason
  pending = r.request.path
  emit()
  return null
}

export function takeImageHandoff(): string | null {
  const p = pending
  pending = null
  return p
}

export const usePendingImageHandoff = (): string | null =>
  useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => pending)
