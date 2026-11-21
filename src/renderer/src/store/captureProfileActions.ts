/**
 * Capture-profile UI hand-off (CAP-profiles). Commands queue an apply id; the CaptureProfilesPanel
 * consumes it after Preferences opens. Applying never starts a recording.
 */

let pendingApplyId: string | null = null
const listeners = new Set<() => void>()

export function requestApplyCaptureProfile(id: string): void {
  pendingApplyId = id
  for (const l of listeners) l()
}

/** Take and clear a pending apply id (or null). */
export function takePendingCaptureProfileApply(): string | null {
  const id = pendingApplyId
  pendingApplyId = null
  return id
}

export function onCaptureProfileApplyRequest(cb: () => void): () => void {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}
