/**
 * Home Storage card helpers (UX-home-today-card).
 * Keeps window.api out of HubView (UI layer ratchet).
 */
import type { StorageInfo, StorageKind } from '../../../shared/types'

export async function readHomeStorageInfo(): Promise<StorageInfo | null> {
  try {
    return await window.api.storage.info()
  } catch {
    return null
  }
}

export async function clearHomeStorage(kind: StorageKind): Promise<{ ok: boolean; error?: string }> {
  return window.api.storage.clear(kind)
}
