/**
 * Renderer model for Updates / Labs (no JSX).
 * Views subscribe here instead of calling `window.api.updates` (UI layer ratchet).
 */
import { useSyncExternalStore } from 'react'
import { labsVisible as labsVisibleFor } from '../../../shared/flags'
import type { InstallResult, UpdateSettings, UpdatesView } from '../../../shared/updates'
import { getState as getProjectState } from './project'

let view: UpdatesView | null = null
let started = false
const listeners = new Set<() => void>()

const emit = (): void => {
  for (const l of listeners) l()
}

const setView = (v: UpdatesView): UpdatesView => {
  view = v
  emit()
  return v
}

/** Start get + onChanged once; Prefs Groups remount, so the model must outlive them. */
function ensureStarted(): void {
  if (started) return
  started = true
  void window.api.updates.get().then(setView).catch(() => {
    /* leave null until onChanged or a later get */
  })
  window.api.updates.onChanged(setView)
}

function subscribe(listener: () => void): () => void {
  ensureStarted()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const getUpdatesView = (): UpdatesView | null => {
  ensureStarted()
  return view
}

/** Live UpdatesView for Preferences / About / Labs. */
export const useUpdatesView = (): UpdatesView | null => useSyncExternalStore(subscribe, getUpdatesView)

/** Settings → Labs visibility (private-dev packaged or unpackaged develop). */
export function labsVisibleFromView(v: UpdatesView | null): boolean {
  if (!v) return false
  return labsVisibleFor(v.version, v.packaged)
}

export const useLabsVisible = (): boolean => labsVisibleFromView(useUpdatesView())

async function apply(p: Promise<UpdatesView>): Promise<UpdatesView> {
  return setView(await p)
}

export const getUpdates = (): Promise<UpdatesView> => apply(window.api.updates.get())

export const setUpdateSettings = (patch: Partial<UpdateSettings>): Promise<UpdatesView> =>
  apply(window.api.updates.setSettings(patch))

export const setInstallOnQuit = (on: boolean): Promise<UpdatesView> => apply(window.api.updates.setInstallOnQuit(on))

export const checkUpdates = (): Promise<UpdatesView> => apply(window.api.updates.check())

export const downloadUpdate = (): Promise<UpdatesView> => apply(window.api.updates.download())

export const cancelUpdateDownload = (): Promise<UpdatesView> => apply(window.api.updates.cancelDownload())

export const installWhenClosed = (on: boolean): Promise<UpdatesView> => apply(window.api.updates.installWhenClosed(on))

export const openReleasesPage = (): Promise<void> => window.api.updates.openReleases()

/** Unsaved work for install blockers (same rule as App projectInfo). */
export function projectUnsavedForUpdates(): boolean {
  const s = getProjectState()
  return s.dirty || (!s.filePath && (s.project.media.length > 0 || s.project.audio.length > 0))
}

/**
 * Explicit Development-feed rollback only (never automatic).
 * `installPrevious` is optional on older preload shapes; no-op result when absent.
 */
export async function installPrevious(
  version: string,
  unsavedWork: boolean = projectUnsavedForUpdates(),
  confirmOthers = false
): Promise<InstallResult> {
  const api = window.api.updates as typeof window.api.updates & {
    installPrevious?: (v: string, u: boolean, c?: boolean) => Promise<InstallResult>
  }
  if (typeof api.installPrevious !== 'function') {
    const v = getUpdatesView()
    return { ok: false, blockers: [], view: v ?? (await getUpdates()) }
  }
  const result = await api.installPrevious(version, unsavedWork, confirmOthers)
  setView(result.view)
  return result
}
