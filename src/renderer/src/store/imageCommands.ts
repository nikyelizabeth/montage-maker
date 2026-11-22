import { useSyncExternalStore } from 'react'

/**
 * Image Studio commands (IMG-keymaps): a registry command run from App (Ctrl K, menus, preset keys) asks the Image page
 * to do one quick-edit action. Like imageHandoff, the request waits here until the page is mounted and takes it once.
 * Only quick-edit stack changes; the original file is never touched.
 */
export type ImageCommandKind = 'rotateLeft' | 'rotateRight' | 'resetEdits' | 'openMerges' | 'openThumbnail' | 'openSocialTemplates'

let pending: ImageCommandKind | null = null
const subs = new Set<() => void>()
const emit = (): void => subs.forEach((f) => f())

export function requestImageCommand(kind: ImageCommandKind): void {
  pending = kind
  emit()
}

export function takeImageCommand(): ImageCommandKind | null {
  const k = pending
  pending = null
  return k
}

export const usePendingImageCommand = (): ImageCommandKind | null =>
  useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => pending)
