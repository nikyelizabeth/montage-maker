/** Pure helpers extracted from BrowserView.tsx (ARCH-complexity-renderer-src-components-BrowserView-tsx). */
import { siteOf } from '../../../shared/browser'

export type BrowserKeyAction = 'toggle-history' | 'new-private-window' | 'new-window' | null

/** Ctrl+H / Ctrl+Shift+N / Ctrl+N while Browser chrome has focus (exact prior modifier rules). */
export function browserKeyAction(e: {
  ctrlKey: boolean
  altKey: boolean
  metaKey: boolean
  shiftKey: boolean
  key: string
}): BrowserKeyAction {
  if (!e.ctrlKey || e.altKey || e.metaKey) return null
  const k = e.key.toLowerCase()
  if (k === 'h' && !e.shiftKey) return 'toggle-history'
  if (k === 'n' && e.shiftKey) return 'new-private-window'
  if (k === 'n' && !e.shiftKey) return 'new-window'
  return null
}

/** Blank tab: no url and no error (same as prior `!!tab && !tab.url && !tab.error`). */
export function tabIsBlank(tab: { url: string; error?: string | null } | null | undefined): boolean {
  return !!tab && !tab.url && !tab.error
}

/** Page content ready; menus/dialogs park via covered, they do not clear readiness. */
export function browserPageReady(opts: {
  hasSnap: boolean
  locked: boolean
  tab: { url: string; error?: string | null } | null | undefined
}): boolean {
  return opts.hasSnap && !opts.locked && !!opts.tab && !tabIsBlank(opts.tab) && !opts.tab.error
}

/** After capture (or nothing to capture), allow bounds(visible=false). */
export function parkHides(covered: boolean, hideReady: boolean): boolean {
  return covered && hideReady
}

export function browserPageVisible(pageReady: boolean, covered: boolean, parkHideReady: boolean): boolean {
  return pageReady && !parkHides(covered, parkHideReady)
}

/** Tab chip label body (loading prefix applied by caller). */
export function tabTitleBody(
  t: { title: string; url: string },
  isPrivate: boolean
): string {
  return t.title || (t.url ? siteOf(t.url) : '') || (isPrivate ? 'New Private tab' : 'New tab')
}

export function addressLockGlyph(url: string | undefined | null): '🔒' | '○' {
  return url?.startsWith('https:') ? '🔒' : '○'
}

export function blockedPopupsHeading(count: number): string {
  return `${count} popup${count === 1 ? '' : 's'} blocked`
}

export function shortPopupUrl(url: string, max = 90): string {
  return url.length > max ? `${url.slice(0, max)}…` : url
}

export function savePasswordHeading(prompt: { update?: boolean; site: string; username?: string }): string {
  const site = prompt.site.replace(/^https?:\/\//, '')
  const user = prompt.username ? ` (${prompt.username})` : ''
  return `${prompt.update ? 'Update' : 'Save'} password for ${site}${user}?`
}

export function savePasswordConfirmLabel(update: boolean | undefined): string {
  return update ? 'Update' : 'Save'
}

/** Dropped tab id from dataTransfer; null when missing/invalid. */
export function parseDroppedTabId(raw: string): number | null {
  const id = Number(raw)
  if (!Number.isFinite(id) || !id) return null
  return id
}

export function tabAlreadyHere(id: number, tabIds: readonly number[]): boolean {
  return tabIds.some((t) => t === id)
}

/** Tear-off when dropEffect is none and the pointer left the window (not 0,0 cancel). */
export function shouldTearOffTab(dropEffect: string, screenX: number, screenY: number): boolean {
  return dropEffect === 'none' && (screenX !== 0 || screenY !== 0)
}

export function togglePanelValue<T>(cur: T | null, target: T): T | null {
  return cur === target ? null : target
}

export function navReloadAction(loading: boolean | undefined): 'stop' | 'reload' {
  return loading ? 'stop' : 'reload'
}

/** Park captureStill reply: ok + data:image/ URL. */
export function captureStillDataUrl(r: { ok?: boolean; dataUrl?: unknown }): string | null {
  const ok = !!r.ok && typeof r.dataUrl === 'string' && r.dataUrl.startsWith('data:image/')
  return ok ? (r.dataUrl as string) : null
}

export function deniedPermissionsNote(denied: readonly string[]): string {
  return `This page asked for ${denied.join(', ')}. The Browser refuses all site permissions.`
}
