import { app } from 'electron'
import { clampMaxMonitors } from '../shared/monitors'
import path from 'node:path'
import { OUTPUT_FOLDER } from './channel'
import { CPU_COUNT } from './limits'
import { currentBudget, setPerformance } from './performance'
import { getDataKeyHandle, isEncrypted } from './security'
import { readAppJson, writeAppJson } from './storage'
import { DEFAULT_CONVERT, type ConvertSettings } from '../shared/convert'
import { exportFormat, resolveExportFormatId } from '../shared/exportFormats'
import { cleanAudio } from '../shared/audioQuality'
import { DEFAULT_PERFORMANCE, qualityFromCrf, type PerformanceSettings } from '../shared/perf'
import { DEFAULT_AUTO_LOCK } from '../shared/library'
import { draftFrom, initialSetup, normalizeSetup, ZOOMS } from '../shared/setup'
import { normalizeBackground } from '../shared/background'
import { indexingForDisk, normalizeAi, normalizeIndexing } from '../shared/ai'
import { cleanTooltips } from '../shared/help'
import { cleanFirstUse } from '../shared/firstUseTips'
import { cleanAppearance } from '../shared/appearance'
import { normalizeRecentMeta } from '../shared/recentMeta'
import { normalizeMediaOrder } from '../shared/mediaOrder'
import { parseToolbarPrefs } from '../shared/toolbarModel'
import { parseStartup } from '../shared/windowState'
import { parseStartupPref } from '../shared/startup'
import { normalizeLayout, normalizeStudios } from '../shared/layoutPrefs'
import { normalizeInspector } from '../shared/inspector'
import { DEFAULT_WORKSPACE_MODE, parseWorkspaceMode } from '../shared/workspaceMode'
import { normalizeKnownLibraries } from '../shared/knownLibraries'
import { acceptSettingsKeymap } from '../shared/shortcuts'
import { cleanBrowserDownload } from '../shared/extract'
import { lockOpenProjectsWhenAppLocks as lockProjectsOnAppLock } from '../shared/lockOpenProjectsWhenAppLocks'
import {
  DEFAULT_ADVANCED_LAYOUT,
  DEFAULT_LIBRARY_PREFS,
  DEFAULT_RENDER_SETTINGS,
  DEFAULT_UI,
  MONITOR_MIN_DB,
  type AppSettings,
  type LibraryPrefs,
  type UiPrefs
} from '../shared/types'

export function defaultSettings(): AppSettings {
  return {
    outputDir: path.join(app.getPath('videos'), OUTPUT_FOLDER),
    ui: normalizeUi(undefined),
    render: { ...DEFAULT_RENDER_SETTINGS },
    taskConcurrency: 2,
    convertPresets: [],
    convert: { ...DEFAULT_CONVERT },
    performance: { ...DEFAULT_PERFORMANCE },
    // Default ON: new profiles lock open protected projects when the app locks.
    lockOpenProjectsWhenAppLocks: true
  }
}

/** The saved hover-preview switches that are exactly 'on' or 'off' (anything else is omitted). */
function normalizeHoverPrefs(saved: Partial<UiPrefs> | undefined): Pick<Partial<UiPrefs>, 'hoverPreview' | 'hoverSnippet' | 'homeHoverPreview'> {
  return {
    ...(saved?.hoverPreview === 'on' || saved?.hoverPreview === 'off' ? { hoverPreview: saved.hoverPreview } : {}),
    ...(saved?.hoverSnippet === 'on' || saved?.hoverSnippet === 'off' ? { hoverSnippet: saved.hoverSnippet } : {}),
    ...(saved?.homeHoverPreview === 'on' || saved?.homeHoverPreview === 'off' ? { homeHoverPreview: saved.homeHoverPreview } : {})
  }
}

/** The saved window preferences (startup mode and the restore switches), or nothing when absent. */
function normalizeWindowPrefs(w: UiPrefs['window']): Pick<Partial<UiPrefs>, 'window'> {
  if (!w || typeof w !== 'object') return {}
  return {
    window: {
      startup: parseStartup(w.startup),
      ...(typeof w.autoPlace === 'boolean' ? { autoPlace: w.autoPlace } : {}),
      ...(typeof w.restoreHidden === 'boolean' ? { restoreHidden: w.restoreHidden } : {}),
      ...(typeof w.restoreFullscreen === 'boolean' ? { restoreFullscreen: w.restoreFullscreen } : {})
    }
  }
}

export function normalizeUi(saved: Partial<UiPrefs> | undefined): UiPrefs {
  const startMode = saved?.startMode === 'quick' || saved?.startMode === 'advanced' ? saved.startMode : 'last'
  const last = saved?.mode === 'advanced' ? 'advanced' : 'quick'
  const recent = Array.isArray(saved?.recent) ? saved.recent.filter((p): p is string => typeof p === 'string').slice(0, 10) : [...DEFAULT_UI.recent]
  const recentMeta = normalizeRecentMeta(saved?.recentMeta, recent)
  const keymap = acceptSettingsKeymap(saved?.keymap)
  // Absent / corrupt → omitted so callers apply DEFAULT_BROWSER_DOWNLOAD (Library on, Downloads off).
  const browserDownload = cleanBrowserDownload(saved?.browserDownload)
  return {
    mode: startMode === 'last' ? last : startMode,
    startMode,
    quick: normalizeLayout(saved?.quick),
    advanced: normalizeLayout(saved?.advanced, DEFAULT_ADVANCED_LAYOUT),
    recent,
    ...(recentMeta ? { recentMeta } : {}),
    ...(saved?.monitor && Number.isFinite(saved.monitor.db)
      ? { monitor: { db: Math.min(0, Math.max(MONITOR_MIN_DB, saved.monitor.db)), mute: !!saved.monitor.mute } }
      : {}),
    ...(saved?.library ? { library: normalizeLibraryPrefs(saved.library) } : {}),
    ...(saved?.media ? { media: normalizeMediaOrder(saved.media) } : {}),
    ...(typeof saved?.zoom === 'number' && ZOOMS.includes(saved.zoom) ? { zoom: saved.zoom } : {}),
    ...(saved?.motion === 'reduce' || saved?.motion === 'full' || saved?.motion === 'system' ? { motion: saved.motion } : {}),
    ...(saved?.appearance && typeof saved.appearance === 'object' ? { appearance: cleanAppearance(saved.appearance) } : {}),
    ...(cleanTooltips(saved?.tips) ? { tips: cleanTooltips(saved?.tips) } : {}),
    ...(cleanFirstUse(saved?.firstUse) ? { firstUse: cleanFirstUse(saved?.firstUse) } : {}),
    ...(saved?.inspector ? { inspector: normalizeInspector(saved.inspector) } : {}),
    ...normalizeHoverPrefs(saved),
    ...(saved?.showBrowserPreviewsWhileLocked === true ? { showBrowserPreviewsWhileLocked: true } : {}),
    ...(typeof saved?.rememberPopouts === 'boolean' ? { rememberPopouts: saved.rememberPopouts } : {}),
    ...(typeof saved?.maxMonitors === 'number' ? { maxMonitors: clampMaxMonitors(saved.maxMonitors) } : {}),
    ...(parseToolbarPrefs(saved?.toolbar) ? { toolbar: parseToolbarPrefs(saved?.toolbar) } : {}),
    ...(parseStartupPref(saved?.launch) ? { launch: parseStartupPref(saved?.launch) } : {}),
    ...(parseWorkspaceMode(saved?.workspaceMode) !== DEFAULT_WORKSPACE_MODE ? { workspaceMode: parseWorkspaceMode(saved?.workspaceMode) } : {}),
    ...(normalizeStudios(saved?.studios) ? { studios: normalizeStudios(saved?.studios) } : {}),
    ...normalizeWindowPrefs(saved?.window),
    // Corrupt / wrong-version maps are refused (omitted); default Mirage applies.
    ...(keymap ? { keymap } : {}),
    ...(browserDownload ? { browserDownload } : {})
  }
}

const folder = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v : undefined)

function normalizeFolders(v: AppSettings['folders']): AppSettings['folders'] {
  if (!v || typeof v !== 'object') return undefined
  const favorites = Array.isArray(v.favorites) ? v.favorites.map(folder).filter((f): f is string => !!f).slice(0, 20) : []
  const out = {
    ...(folder(v.projects) ? { projects: v.projects } : {}),
    ...(folder(v.convert) ? { convert: v.convert } : {}),
    ...(folder(v.split) ? { split: v.split } : {}),
    ...(folder(v.extract) ? { extract: v.extract } : {}),
    ...(favorites.length ? { favorites } : {})
  }
  return Object.keys(out).length ? out : undefined
}

const SORTS = ['title', 'name', 'imported', 'captured', 'modified', 'type', 'duration', 'dimensions', 'size', 'prep', 'favorite', 'recent']
const GROUPS = ['none', 'month', 'type', 'folder', 'favorites', 'tag']

function normalizeLibraryPrefs(p: Partial<LibraryPrefs> & { group?: boolean }): LibraryPrefs {
  const d = DEFAULT_LIBRARY_PREFS
  return {
    view: p.view === 'table' || p.view === 'list' ? p.view : 'grid',
    thumb: typeof p.thumb === 'number' && Number.isFinite(p.thumb) ? Math.min(400, Math.max(90, Math.round(p.thumb))) : d.thumb,
    sort: SORTS.includes(p.sort as string) ? (p.sort as LibraryPrefs['sort']) : d.sort,
    desc: typeof p.desc === 'boolean' ? p.desc : d.desc,
    // Older settings saved a "by month" checkbox.
    groupBy: GROUPS.includes(p.groupBy as string) ? (p.groupBy as LibraryPrefs['groupBy']) : p.group ? 'month' : 'none',
    deep: typeof p.deep === 'boolean' ? p.deep : d.deep
  }
}

/** Settings saved before quality levels existed only have a CRF; the closest level is derived from it. */
function normalizeConvert(saved: Partial<ConvertSettings> | undefined): ConvertSettings {
  const s = { ...DEFAULT_CONVERT, ...(saved ?? {}) }
  if (!saved?.videoQuality) s.videoQuality = qualityFromCrf(s.crf)
  return s
}

/** Settings from before performance modes: a changed "N at a time" becomes a Custom limit; otherwise Auto. */
function normalizePerformance(saved: Partial<AppSettings>): PerformanceSettings {
  if (saved.performance) return { ...DEFAULT_PERFORMANCE, ...saved.performance }
  const n = saved.taskConcurrency
  if (n == null || n === 2) return { ...DEFAULT_PERFORMANCE }
  return { ...DEFAULT_PERFORMANCE, mode: 'custom', maxJobs: n, cpuThreads: CPU_COUNT, scanConcurrency: 6, memoryMB: 4096 }
}

/** Returns null while the settings are encrypted and the app is locked. */
export async function loadSettings(): Promise<AppSettings | null> {
  if (isEncrypted() && !getDataKeyHandle()) return null
  const base = defaultSettings()
  const saved = await readAppJson<Partial<AppSettings>>('settings').catch(() => null)
  if (!saved) {
    setPerformance(base.performance)
    // Nothing saved yet: a new install, which gets the first-run setup.
    return { ...base, setup: initialSetup('new') }
  }
  const settings: AppSettings = {
    // Saved fields without their own checks below (layout, overlay, text and filter presets) are kept as saved.
    ...saved,
    outputDir: saved.outputDir || base.outputDir,
    ui: normalizeUi(saved.ui),
    render: { ...base.render, ...(saved.render ?? {}) },
    taskConcurrency: saved.taskConcurrency ?? base.taskConcurrency,
    convertPresets: Array.isArray(saved.convertPresets)
      ? saved.convertPresets.map((p) => ({ name: p.name, settings: normalizeConvert(p.settings) }))
      : [],
    convert: normalizeConvert(saved.convert),
    performance: normalizePerformance(saved),
    exportPresets: Array.isArray(saved.exportPresets)
      ? saved.exportPresets
          .filter((p) => p && typeof p.name === 'string' && /^\d+x\d+$/.test(String(p.resolution)))
          .map((p) => ({
            id: String(p.id),
            name: p.name.slice(0, 80),
            format: resolveExportFormatId(p.format).id,
            quality: p.quality === 'high' || p.quality === 'small' ? p.quality : 'standard',
            resolution: p.resolution,
            fps: Number(p.fps) || 30,
            ...(p.audio ? { audio: cleanAudio(exportFormat(resolveExportFormatId(p.format).id).container, p.audio) } : {})
          }))
      : [],
    ...(typeof saved.libraryDir === 'string' && saved.libraryDir ? { libraryDir: saved.libraryDir } : { libraryDir: undefined }),
    knownLibraries: normalizeKnownLibraries(
      saved.knownLibraries,
      typeof saved.libraryDir === 'string' && saved.libraryDir ? saved.libraryDir : undefined
    ),
    // Saved as a boolean by versions before the AI work (true/false), or as 'off' | 'basic' | 'smart'.
    indexing: normalizeIndexing(saved.indexing),
    indexProtected: typeof saved.indexProtected === 'boolean' ? saved.indexProtected : undefined,
    sortNewSince: typeof saved.sortNewSince === 'string' && !Number.isNaN(Date.parse(saved.sortNewSince)) ? saved.sortNewSince : undefined,
    ai: normalizeAi(saved.ai),
    preparation: ['basic', 'balanced', 'editing', 'pause'].includes(saved.preparation as string) ? saved.preparation : undefined,
    folders: normalizeFolders(saved.folders),
    protectNewProjects: saved.protectNewProjects === true ? true : undefined,
    // Absent on existing profiles → ON (migration). Only explicit false stays off.
    lockOpenProjectsWhenAppLocks: lockProjectsOnAppLock(saved.lockOpenProjectsWhenAppLocks),
    exportCollision: saved.exportCollision === 'replace' ? 'replace' : undefined,
    background: normalizeBackground(saved.background, isEncrypted())
  }
  settings.setup = normalizeSetup(saved.setup, draftFrom(settings, DEFAULT_AUTO_LOCK))
  setPerformance(settings.performance)
  return settings
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  setPerformance(settings.performance)
  // Older versions read this field; keep it close to what actually runs (they only allow 1–4).
  // `indexing` stays a boolean unless it is 'smart', so an older version still reads "off" as off.
  const compat = {
    ...settings,
    taskConcurrency: Math.min(4, Math.max(1, currentBudget().workers)),
    indexing: indexingForDisk(normalizeIndexing(settings.indexing)),
    ai: normalizeAi(settings.ai)
  }
  await writeAppJson('settings', compat)
}
