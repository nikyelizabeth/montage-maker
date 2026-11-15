/**
 * REACH-10: Browser "Send to project" — Library captures / finished downloads into the open project,
 * and page-media downloads that arm an auto-add once Library delivery lands.
 * No new IPC: reuses addAssets / addJobOutputs from App (same as Library / Jobs).
 */

import type { AssetView } from '../../../shared/library'
import { isBrowserCaptureAsset } from './browserCaptures'

export type BrowserSendToProjectHost = {
  addAssets: (assets: AssetView[]) => void
  addJobOutputs: (id: string) => Promise<void>
  projectLocked: () => boolean
  notice: (text: string) => void
}

let host: BrowserSendToProjectHost | null = null
/** One-shot: next Media open forces Library + Send-to-project bulk CTA. */
let forceSend = false
/** After a page-media Send starts: add new Browser captures imported at/after this time. */
let pendingSince = 0
let pendingLeft = 0
const seen = new Set<string>()

/** App wires the project-import host once (addAssets / addJobOutputs / lock / notice). */
export function setBrowserSendToProjectHost(next: BrowserSendToProjectHost | null): void {
  host = next
}

/** Mark the next Media open as Send to project (Library on + bulk CTA). */
export function markBrowserForceSendToProject(): void {
  forceSend = true
}

/** Consume the one-shot force flag (sticky until taken). */
export function takeBrowserForceSendToProject(): boolean {
  if (!forceSend) return false
  forceSend = false
  return true
}

/** Peek without consuming (toolbar aria / Media already open). */
export function peekBrowserForceSendToProject(): boolean {
  return forceSend
}

/**
 * Why the toolbar Send to project control should stay disabled (besides no tab URL).
 * Session model is one open project: "no project" surfaces as locked / not writable.
 */
export function browserSendToProjectBlockReason(libraryMissing: boolean): string | null {
  if (libraryMissing) return 'there is no Library yet. Set one up in the Library tab first.'
  if (host?.projectLocked()) return 'the project is locked. Unlock it before adding items.'
  return null
}

/** After mediaPick starts for Send to project: add the next `count` Browser captures. */
export function armBrowserSendToProject(count: number): void {
  pendingSince = Date.now() - 1500
  pendingLeft = Math.max(1, count | 0)
  seen.clear()
}

export function browserSendToProjectPending(): boolean {
  return pendingLeft > 0
}

/** Immediate send for Captures rows (already in the Library). */
export function sendCaptureAssetsToProject(assets: readonly AssetView[]): void {
  if (!host) return
  if (host.projectLocked()) {
    host.notice('The project is locked. Unlock it (Montage tab) before adding items to it.')
    return
  }
  const list = assets.filter((a) => a.kind === 'image' || a.kind === 'video' || a.kind === 'audio' || a.kind === 'gif')
  if (!list.length) {
    host.notice('Nothing there can be added (locked, or not a picture, video or sound).')
    return
  }
  host.addAssets(list)
}

/** Finished Browser download job → project (Jobs "Add to project" path). */
export function sendDownloadJobToProject(jobId: string): void {
  if (!host) return
  if (host.projectLocked()) {
    host.notice('The project is locked. Unlock it (Montage tab) before adding items to it.')
    return
  }
  void host.addJobOutputs(jobId)
}

/**
 * When Library updates, add newly delivered Browser captures that were armed by a Send to project download.
 * Idempotent per asset id until the pending count is satisfied.
 */
export function flushPendingSendToProject(assets: readonly AssetView[]): void {
  if (!host || pendingLeft <= 0 || !pendingSince) return
  if (host.projectLocked()) return
  const fresh = assets.filter((a) => {
    if (!isBrowserCaptureAsset(a) || seen.has(a.id)) return false
    const t = Date.parse(a.importedAt)
    return Number.isFinite(t) && t >= pendingSince
  })
  if (!fresh.length) return
  for (const a of fresh) seen.add(a.id)
  const batch = fresh.slice(0, pendingLeft)
  host.addAssets(batch)
  pendingLeft = Math.max(0, pendingLeft - batch.length)
  if (pendingLeft === 0) {
    pendingSince = 0
    seen.clear()
  }
}
