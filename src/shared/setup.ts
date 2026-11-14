import { AUTO_LOCK_MINUTES, PREP_POLICIES, type AutoLock, type PrepPolicy } from './library'
import { exportFormat, offeredExportFormats, resolveExportFormatId, type ExportFormatId } from './exportFormats'
import { MODE_LABELS, type OutputQuality, type PerfMode } from './perf'
import { isValidResolution } from './outputLimits'
import type { AppSettings, Resolution, UiPrefs } from './types'
import { DEFAULT_TOOLTIPS, TOOLTIP_DELAYS } from './help'
import { STARTUP_MODES, type StartupMode } from './windowState'

export const STARTUP_LABELS: Record<StartupMode, string> = {
  last: 'As I left it (fullscreen, maximized or windowed)',
  fullscreen: 'Always fullscreen',
  maximized: 'Always maximized',
  windowed: 'Always windowed'
}

/**
 * First-run setup. Its progress is kept in the settings so an interrupted setup continues where it
 * stopped. Only choices are kept: never passwords, keys or anything typed into a password field.
 */
export const SETUP_VERSION = 1

export const SETUP_STEPS = [
  { id: 'welcome', label: 'Welcome' },
  { id: 'make', label: 'What to make' },
  { id: 'look', label: 'Your look' },
  { id: 'profile', label: 'Profile and privacy' },
  { id: 'quick', label: 'Quick setup' },
  { id: 'land', label: 'Land in Hub' }
] as const

/** What the person wants to make (step 2). Only decides which Quick-setup rows show; not saved. */
export const MAKE_CHOICES = [
  { id: 'video', label: 'Video', help: 'Montages and edited videos.' },
  { id: 'music', label: 'Music', help: 'Songs and audio projects.' },
  { id: 'combined', label: 'Music Video', help: 'Video and music in one project.' }
] as const
export type MakeChoice = (typeof MAKE_CHOICES)[number]['id']
export type SetupStepId = (typeof SETUP_STEPS)[number]['id']

/** What the Library should be: left as it is, or created/set up as unencrypted, mixed or fully encrypted. */
export type LibrarySetup = 'keep' | 'plain' | 'mixed' | 'encrypted'
export type MotionPref = 'system' | 'reduce' | 'full'

export interface SetupDraft {
  startMode: UiPrefs['startMode']
  /** How the main window opens (fullscreen / maximized / windowed / as left); `UiPrefs.window.startup`. */
  startup: StartupMode
  outputDir: string
  /** null: inside the output folder, as before ("Converted", "Split"). */
  convertDir: string | null
  splitDir: string | null
  /** null: the system's Documents folder. */
  projectsDir: string | null
  favorites: string[]
  library: LibrarySetup
  protectNewProjects: boolean
  autoLock: AutoLock
  perfMode: PerfMode
  preparation: PrepPolicy
  format: ExportFormatId
  quality: OutputQuality
  resolution: Resolution
  fps: number
  collision: 'number' | 'replace'
  zoom: number
  motion: MotionPref
  /** Hover/focus tooltips: off, or the delay in milliseconds. */
  tips: 'off' | number
  /** Open the Tutorial when setup is applied (not a setting). */
  openTutorial: boolean
}

export interface SetupState {
  version: number
  /** A new install gets the setup; an existing one a short introduction instead. */
  kind: 'new' | 'existing'
  status: 'pending' | 'started' | 'done' | 'skipped'
  step: number
  draft?: SetupDraft
  finishedAt?: string
}

/** Where an install starts: a new one (no settings saved yet) or one that already had settings. */
export const initialSetup = (kind: SetupState['kind']): SetupState => ({ version: SETUP_VERSION, kind, status: 'pending', step: 0 })

export const ZOOMS = [0.8, 0.9, 1, 1.1, 1.25, 1.5]
export const FPS_CHOICES = [24, 25, 30, 50, 60, 120]
/** Offered in Advanced Mode only (see `HIGH_FPS_NOTE`). */
export const ADVANCED_FPS = [144, 240]
export const HIGH_FPS_NOTE =
  'Above 60 fps, animated parts (transitions, scrolling text, pans and zooms, overlays, Ken Burns) move more smoothly on high-refresh screens. ' +
  'Ordinary 30 or 60 fps footage repeats its frames (frame interpolation is planned for a later version). Exports take roughly proportionally longer and files are larger.'

/** Frame rates to offer, in order: the usual ones, the Advanced-only ones in Advanced Mode, and the current one if it's neither. */
export function fpsChoices(advanced: boolean, current?: number): number[] {
  const list = [...FPS_CHOICES, ...(advanced ? ADVANCED_FPS : [])]
  if (current != null && Number.isFinite(current) && current > 0 && !list.includes(current)) list.push(current)
  return list.sort((a, b) => a - b)
}
const PERF_MODES: PerfMode[] = ['auto', 'balanced', 'max', 'custom']
const PREP: PrepPolicy[] = ['basic', 'balanced', 'editing', 'pause']
const LIBRARY: LibrarySetup[] = ['keep', 'plain', 'mixed', 'encrypted']

const text = (v: unknown, max = 1000): string | null => (typeof v === 'string' && v.trim() ? v.slice(0, max) : null)
const pick = <T,>(v: unknown, list: readonly T[], fallback: T): T => (list.includes(v as T) ? (v as T) : fallback)

/** The draft as read back from settings: every field checked, anything else dropped. */
export function cleanDraft(raw: unknown, base: SetupDraft): SetupDraft {
  const d = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof SetupDraft, unknown>>
  const lock = (d.autoLock ?? {}) as Partial<AutoLock>
  return {
    startMode: pick(d.startMode, ['last', 'quick', 'advanced'] as const, base.startMode),
    startup: pick(d.startup, STARTUP_MODES, base.startup),
    outputDir: text(d.outputDir) ?? base.outputDir,
    convertDir: d.convertDir === null ? null : (text(d.convertDir) ?? base.convertDir),
    splitDir: d.splitDir === null ? null : (text(d.splitDir) ?? base.splitDir),
    projectsDir: d.projectsDir === null ? null : (text(d.projectsDir) ?? base.projectsDir),
    favorites: Array.isArray(d.favorites) ? [...new Set(d.favorites.map((f) => text(f)).filter((f): f is string => !!f))].slice(0, 20) : base.favorites,
    library: pick(d.library, LIBRARY, base.library),
    protectNewProjects: typeof d.protectNewProjects === 'boolean' ? d.protectNewProjects : base.protectNewProjects,
    autoLock: {
      idleMinutes: pick(lock.idleMinutes, AUTO_LOCK_MINUTES, base.autoLock.idleMinutes),
      onSleep: typeof lock.onSleep === 'boolean' ? lock.onSleep : base.autoLock.onSleep
    },
    perfMode: pick(d.perfMode, PERF_MODES, base.perfMode),
    preparation: pick(d.preparation, PREP, base.preparation),
    format: pick(resolveExportFormatId(d.format as string | undefined).id, offeredExportFormats().map((f) => f.id), base.format),
    quality: pick(d.quality, ['high', 'standard', 'small'] as const, base.quality),
    resolution: isValidResolution(d.resolution) ? d.resolution : base.resolution,
    fps: pick(d.fps, [...FPS_CHOICES, ...ADVANCED_FPS], base.fps),
    collision: pick(d.collision, ['number', 'replace'] as const, base.collision),
    zoom: pick(d.zoom, ZOOMS, base.zoom),
    motion: pick(d.motion, ['system', 'reduce', 'full'] as const, base.motion),
    tips: pick(d.tips, ['off', ...TOOLTIP_DELAYS.map((t) => t.ms)] as const, base.tips),
    openTutorial: typeof d.openTutorial === 'boolean' ? d.openTutorial : base.openTutorial
  }
}

/** The saved setup state, checked; settings without one belong to an install from before setup existed. */
export function normalizeSetup(raw: unknown, base: SetupDraft | null): SetupState {
  if (!raw || typeof raw !== 'object') return initialSetup('existing')
  const s = raw as Partial<Record<keyof SetupState, unknown>>
  const out: SetupState = {
    version: SETUP_VERSION,
    kind: s.kind === 'new' ? 'new' : 'existing',
    status: pick(s.status, ['pending', 'started', 'done', 'skipped'] as const, 'pending'),
    step: typeof s.step === 'number' && Number.isInteger(s.step) ? Math.max(0, Math.min(SETUP_STEPS.length - 1, s.step)) : 0
  }
  if (s.draft && base) out.draft = cleanDraft(s.draft, base)
  if (typeof s.finishedAt === 'string') out.finishedAt = s.finishedAt.slice(0, 40)
  return out
}

/**
 * Whether the setup (new install) or the introduction (existing install) opens by itself at start-up. Only a
 * setup nobody has touched asks, and only once: closing it part-way, skipping or finishing never brings it back
 * by itself (Settings → Setup… continues where it stopped).
 */
export function startupPrompt(s: SetupState | undefined): 'setup' | 'intro' | null {
  if (!s || s.status === 'done' || s.status === 'skipped') return null
  if (s.status === 'started') return null
  return s.kind === 'new' ? 'setup' : 'intro'
}

/** A draft that changes nothing: the current settings. */
export function draftFrom(s: AppSettings, autoLock: AutoLock): SetupDraft {
  return {
    startMode: s.ui.startMode,
    startup: s.ui.window?.startup ?? 'last',
    outputDir: s.outputDir,
    convertDir: s.folders?.convert ?? null,
    splitDir: s.folders?.split ?? null,
    projectsDir: s.folders?.projects ?? null,
    favorites: s.folders?.favorites ?? [],
    library: 'keep',
    protectNewProjects: !!s.protectNewProjects,
    autoLock,
    perfMode: s.performance.mode,
    preparation: s.preparation ?? 'balanced',
    format: s.render.format ?? 'mp4-h264',
    quality: s.render.quality ?? 'standard',
    resolution: s.render.resolution,
    fps: s.render.fps,
    collision: s.exportCollision ?? 'number',
    zoom: s.ui.zoom ?? 1,
    motion: s.ui.motion ?? 'system',
    tips: s.ui.tips && !s.ui.tips.show ? 'off' : (s.ui.tips?.delayMs ?? DEFAULT_TOOLTIPS.delayMs),
    openTutorial: false
  }
}

/**
 * The settings with the draft applied. Only defaults change: the open project, existing projects, the
 * Library folder and its contents are left alone (the Library is set up separately, by the user's choice).
 */
export function applyDraft(s: AppSettings, d: SetupDraft): AppSettings {
  const folders = {
    ...(d.projectsDir ? { projects: d.projectsDir } : {}),
    ...(d.convertDir ? { convert: d.convertDir } : {}),
    ...(d.splitDir ? { split: d.splitDir } : {}),
    ...(d.favorites.length ? { favorites: d.favorites } : {})
  }
  return {
    ...s,
    // Set even when empty, so a patch merged over newer settings clears them too.
    folders: Object.keys(folders).length ? folders : undefined,
    outputDir: d.outputDir,
    ui: {
      ...s.ui,
      startMode: d.startMode,
      window: { ...s.ui.window, startup: d.startup },
      zoom: d.zoom,
      motion: d.motion,
      tips: d.tips === 'off' ? { show: false, delayMs: s.ui.tips?.delayMs ?? DEFAULT_TOOLTIPS.delayMs } : { show: true, delayMs: d.tips }
    },
    render: { ...s.render, format: d.format, quality: d.quality, resolution: d.resolution, fps: d.fps },
    performance: { ...s.performance, mode: d.perfMode },
    preparation: d.preparation,
    protectNewProjects: d.protectNewProjects,
    exportCollision: d.collision
  }
}

export interface FolderCheck {
  path: string
  exists: boolean
  /** A test file could be written (in the folder, or the nearest existing folder above it). */
  writable: boolean
  free: number | null
  /** Files and folders already there (up to 1000). */
  entries: number
  /** A Library already lives there. */
  library: boolean
  /** Inside the system's temporary folder. */
  temporary: boolean
  error?: string
}

const GB = 2 ** 30

/** What stops a folder being used (null: it can be used). */
export function folderProblem(c: FolderCheck): string | null {
  if (c.error) return c.error
  if (!c.writable) return "Montage Maker can't write there. Choose a folder you can save files in."
  if (c.temporary) return "That's inside the system's temporary folder, which Windows may empty. Choose a permanent folder."
  return null
}

/** Worth knowing, but not a reason to refuse the folder. */
export function folderNotes(c: FolderCheck, use: 'output' | 'projects' | 'library' | 'favorite'): string[] {
  const notes: string[] = []
  if (!c.exists && use !== 'favorite') notes.push('It will be created when it is first used.')
  if (c.free != null && Number.isFinite(c.free) && c.free < 5 * GB && use !== 'favorite') notes.push(`Only ${(c.free / GB).toFixed(1)} GB free on that drive.`)
  if (c.exists && c.entries > 0 && use === 'output') notes.push('It already has files in it. Existing files are never overwritten unless you choose Replace for an export.')
  if (c.library && use === 'output') notes.push('A Montage Maker Library is in that folder. Keep outputs somewhere else.')
  return notes
}

export interface SetupLibraryState {
  exists: boolean
  items: number
  mode: 'plain' | 'mixed' | 'encrypted'
  shared: 'none' | 'locked' | 'unlocked'
  /** Some protected area is locked, so what it holds can't be counted. */
  lockedAreas: boolean
}

/** The Library steps that Apply would take, in order, and what each one means. */
export function libraryPlan(choice: LibrarySetup, lib: SetupLibraryState): { create: boolean; setPassword: boolean; encryptAll: boolean; note: string | null } {
  const create = choice !== 'keep' && !lib.exists
  const setPassword = (choice === 'mixed' || choice === 'encrypted') && lib.shared === 'none'
  const already = lib.mode === 'encrypted'
  // Only an empty Library is encrypted as part of setup; one with items is encrypted from the Library tab, where space is checked first.
  const encryptAll = choice === 'encrypted' && !already && lib.items === 0 && !lib.lockedAreas
  let note: string | null = null
  if (choice === 'encrypted' && !already && lib.lockedAreas)
    note = 'Some protected folders are locked, so setup can’t tell what they hold. It doesn’t encrypt the Library; unlock them and use “Encrypt the whole Library…” on the Library tab.'
  else if (choice === 'encrypted' && !already && lib.items > 0)
    note = `The Library already has ${lib.items.toLocaleString()} items. Setup doesn't encrypt them; use “Encrypt the whole Library…” on the Library tab when you're ready (it checks space first and keeps each original until its copy is verified).`
  else if (choice === 'plain' && lib.mode !== 'plain' && lib.exists) note = 'The Library already has encrypted parts. Setup leaves them encrypted.'
  else if (choice === 'mixed' && already) note = 'The whole Library is already encrypted. Setup leaves it that way.'
  return { create, setPassword, encryptAll, note }
}

const LIBRARY_LABELS: Record<LibrarySetup, string> = {
  keep: 'Leave as it is',
  plain: 'Unencrypted',
  mixed: 'Unencrypted, with protected folders',
  encrypted: 'Everything encrypted'
}

/** Tooltips as worded in the summary. */
export const tipsLabel = (t: SetupDraft['tips']): string => (t === 'off' ? 'Off (info buttons and the Tutorial still work)' : `Shown after ${t / 1000} s`)

/** One line per choice that differs from the current settings, for the summary. */
export function setupChanges(before: SetupDraft, d: SetupDraft): string[] {
  const out: string[] = []
  const folder = (v: string | null, fallback: string): string => v ?? fallback
  if (d.startMode !== before.startMode) out.push(`Start in: ${d.startMode === 'last' ? 'the mode used last' : d.startMode === 'quick' ? 'Quick Mode' : 'Advanced Mode'}`)
  if (d.startup !== before.startup) out.push(`Window opens: ${STARTUP_LABELS[d.startup]}`)
  if (d.outputDir !== before.outputDir) out.push(`Exports: ${d.outputDir}`)
  if (d.convertDir !== before.convertDir) out.push(`Conversions: ${folder(d.convertDir, 'the output folder › Converted')}`)
  if (d.splitDir !== before.splitDir) out.push(`Split / Trim: ${folder(d.splitDir, 'the output folder › Split')}`)
  if (d.projectsDir !== before.projectsDir) out.push(`Projects: ${folder(d.projectsDir, 'Documents')}`)
  if (d.favorites.join('\n') !== before.favorites.join('\n')) out.push(`Favourite source folders: ${d.favorites.length || 'none'} (nothing in them is imported)`)
  if (d.library !== 'keep') out.push(`Library: ${LIBRARY_LABELS[d.library]}`)
  if (d.protectNewProjects !== before.protectNewProjects) out.push(d.protectNewProjects ? 'New projects: ask for a password' : 'New projects: no password')
  if (d.autoLock.idleMinutes !== before.autoLock.idleMinutes || d.autoLock.onSleep !== before.autoLock.onSleep)
    out.push(`Lock protected folders: ${d.autoLock.idleMinutes ? `after ${d.autoLock.idleMinutes} min idle` : 'not when idle'}${d.autoLock.onSleep ? ', and on sleep' : ''}`)
  if (d.perfMode !== before.perfMode) out.push(`Performance: ${MODE_LABELS[d.perfMode].label}`)
  if (d.preparation !== before.preparation) out.push(`Library preparation: ${PREP_POLICIES.find((p) => p.id === d.preparation)?.label ?? d.preparation}`)
  if (d.format !== before.format || d.quality !== before.quality || d.resolution !== before.resolution || d.fps !== before.fps)
    out.push(`New projects export as: ${exportFormat(d.format).label}, ${d.resolution}, ${d.fps} fps, ${d.quality}`)
  if (d.collision !== before.collision) out.push(`If an export file exists: ${d.collision === 'replace' ? 'replace it' : 'add a number'}`)
  if (d.zoom !== before.zoom) out.push(`Interface scale: ${Math.round(d.zoom * 100)}%`)
  if (d.tips !== before.tips) out.push(`Tooltips: ${tipsLabel(d.tips)}`)
  if (d.openTutorial) out.push('Open the Tutorial afterwards')
  if (d.motion !== before.motion) out.push(`Motion: ${d.motion === 'system' ? 'as Windows is set' : d.motion === 'reduce' ? 'reduced' : 'full'}`)
  return out
}

/** Every choice as it will be after Apply (folders, protection, preparation, output defaults), for the summary. */
export function setupOverview(d: SetupDraft): Array<[string, string]> {
  const off = (v: string | null, fallback: string): string => v ?? fallback
  return [
    ['Start in', d.startMode === 'last' ? 'The mode used last' : d.startMode === 'quick' ? 'Quick Mode' : 'Advanced Mode'],
    ['Window opens', STARTUP_LABELS[d.startup]],
    ['Exports', d.outputDir],
    ['Conversions', off(d.convertDir, `${d.outputDir}\\Converted`)],
    ['Split / Trim', off(d.splitDir, `${d.outputDir}\\Split`)],
    ['Projects', off(d.projectsDir, 'Documents')],
    ['Favourite source folders', d.favorites.length ? `${d.favorites.length} (nothing in them is imported)` : 'None'],
    ['Library', d.library === 'keep' ? 'As it is now (decide later on the Library tab)' : LIBRARY_LABELS[d.library]],
    ['New projects', d.protectNewProjects ? 'Offer a password' : 'No password'],
    ['Lock protected folders', `${d.autoLock.idleMinutes ? `After ${d.autoLock.idleMinutes} min idle` : 'Not when idle'}${d.autoLock.onSleep ? ', and on sleep' : ''}`],
    ['Performance', MODE_LABELS[d.perfMode].label],
    ['Library preparation', PREP_POLICIES.find((p) => p.id === d.preparation)?.label ?? d.preparation],
    ['Export defaults', `${exportFormat(d.format).label}, ${d.resolution}, ${d.fps} fps, ${d.quality}`],
    ['If an export file exists', d.collision === 'replace' ? 'Replace it' : 'Add a number'],
    ['Interface', `${Math.round(d.zoom * 100)}% scale, motion ${d.motion === 'system' ? 'as Windows is set' : d.motion === 'reduce' ? 'reduced' : 'full'}`],
    ['Tooltips', tipsLabel(d.tips)]
  ]
}
