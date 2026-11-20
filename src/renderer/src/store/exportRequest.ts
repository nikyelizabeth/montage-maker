import { useSyncExternalStore } from 'react'
import type { DeliverableVariant, ExportEstimate } from '../../../shared/estimate'
import { cleanJ2k, J2K_DEFAULTS, type J2kOptions } from '../../../shared/jpeg2000'
import { burnInActive, cleanBurnIn, DEFAULT_BURN_IN, type BurnInSettings } from '../../../shared/montage/burnIn'
import {
  formatOf,
  j2kRequestProblem,
  panelFilesProblem,
  variantProblem,
  VERSION_720P,
  VERSION_SQUARE,
  VERSION_VERTICAL,
  versionsProblem,
  versionSuffix,
  type ExportRequest,
  type ExportScope,
  type PanelFile
} from '../../../shared/exportFormats'
import { parseResolution } from '../../../shared/montage/layouts'
import { partsProblem, type PartSplit } from '../../../shared/parts'
import type { Project } from '../../../shared/types'

/** Export window "Run the test again": re-runs this PC's test exports (perf service); results arrive via perf.onChanged. */
export function retestExportFormats(): void {
  void window.api.perf.retest()
}

/** Burn-in watermark (M7): the main-process picture dialog (images only, never protected items); '' when cancelled. */
export async function pickWatermarkImage(): Promise<string> {
  const [file] = await window.api.pickFiles('watermark')
  return file ?? ''
}

/**
 * What the export dialog is set to. The toolbar estimate reads the same settings, so both describe the
 * export that would actually be queued. Kept per project file while the app runs; never saved in the project.
 */
export interface ExportDraft {
  scope: ExportScope
  /** null: the whole montage (the dialog starts from the selected scenes when there are any). */
  range: { start: number; end: number } | null
  split: PartSplit
  countText: string
  /** null: every panel, with music and panel sound and its overlays. */
  panels: PanelFile[] | null
  picked: number[] | null
  name: string
  collision: ExportRequest['collision']
  /** "Also make" (3514nbb): extra versions of the same picture; used only where `versionChoices` allows them. */
  versions: DeliverableVariant[]
  /** JPEG 2000 master options (Advanced view, 3514mb); sent only when the format is `j2k-master`. */
  j2k: J2kOptions
  /** Review-copy burn-in (Advanced › Review copy); off by default. */
  burnIn: BurnInSettings
}

const DEFAULT_DRAFT: ExportDraft = {
  j2k: J2K_DEFAULTS,
  burnIn: { ...DEFAULT_BURN_IN, watermark: { ...DEFAULT_BURN_IN.watermark } },
  versions: [],
  scope: 'full',
  range: null,
  split: { mode: 'single', count: 2, over: 'all' },
  countText: '2',
  panels: null,
  picked: null,
  name: '',
  collision: 'number'
}

let defaults = DEFAULT_DRAFT
let draft = defaults
let owner: string | null = null
const saved = new Map<string, ExportDraft>()
const listeners = new Set<() => void>()
const emit = (): void => {
  for (const l of listeners) l()
}
const subscribe = (l: () => void): (() => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** A project was opened or created: its own settings come back, a new or unsaved one starts from the defaults. */
export function switchExportDraft(filePath: string | null): void {
  if (owner) saved.set(owner, draft)
  owner = filePath
  draft = (filePath && saved.get(filePath)) || defaults
  shared = { ...EMPTY_ESTIMATE }
  emit()
}

/** The settings' default for existing files; a dialog nobody has changed yet picks it up. */
export function setExportDefaults(collision: ExportRequest['collision']): void {
  if (defaults.collision === collision) return
  const untouched = draft === defaults
  defaults = { ...DEFAULT_DRAFT, collision }
  if (untouched) {
    draft = defaults
    emit()
  }
}

/** The project was saved (perhaps to a new file): its settings go with it. */
export function adoptExportDraft(filePath: string): void {
  owner = filePath
}

export function editExportDraft(patch: Partial<ExportDraft>): void {
  draft = { ...draft, ...patch, ...(patch.burnIn ? { burnIn: cleanBurnIn(patch.burnIn) } : {}) }
  emit()
}

export const getExportDraft = (): ExportDraft => {
  if (!draft.burnIn) return { ...draft, burnIn: cleanBurnIn(undefined) }
  return draft
}
export const useExportDraft = (): ExportDraft => useSyncExternalStore(subscribe, getExportDraft)

export interface ResolvedExport {
  request: ExportRequest
  range: { start: number; end: number }
  equal: boolean
  usesRange: boolean
  totalFrames: number
  /** Frames being split (the range, or the whole montage). */
  splitFrames: number
  panels: PanelFile[]
  picked: number[]
  rangeOk: boolean
  splitProblem: string | null
  /** The "Also make" versions this export can make now (empty: the group is hidden). */
  versionChoices: DeliverableVariant[]
  /** The versions offered for the whole montage (empty: the group is hidden); shown ticked-but-disabled while `versionsOff`. */
  versionOffer: DeliverableVariant[]
  /** Why the chosen part can't have versions (Part, Each panel), shown in the group's "i"; null when they can. */
  versionsOff: string | null
  /** Why this export can't be queued as set up, if it can't. */
  problem: string | null
}

/** The request the dialog would queue, with what makes it invalid. Output names and format checks come from the dialog. */
export function resolveExport(project: Project, d: ExportDraft): ResolvedExport {
  const a = project.arrangement
  const s = project.render
  const range = d.range ?? { start: 0, end: a.duration }
  const content = a.scenes.find((x) => !x.card)
  const panels = d.panels ?? (content?.panels ?? []).map((p) => ({ panel: p.index, sound: 'both' as const, overlays: true }))
  const picked = d.picked ?? (content?.panels ?? []).map((p) => p.index)
  const rangeOk = range.end > range.start + 0.05 && range.start >= 0 && range.end <= a.duration + 0.001
  const equal = d.scope === 'range' && d.split.mode === 'equal'
  const usesRange = d.scope === 'range' && !(equal && d.split.over === 'all')
  const totalFrames = Math.round(a.duration * s.fps)
  const splitFrames = usesRange ? Math.max(0, Math.min(totalFrames, Math.round(range.end * s.fps)) - Math.max(0, Math.round(range.start * s.fps))) : totalFrames
  const splitProblem = equal ? partsProblem(d.split.count, splitFrames) : null
  const chosen = d.scope === 'panels' ? panels.filter((p) => picked.includes(p.panel)) : undefined
  const [W, H] = parseResolution(s.resolution)
  const fmt = formatOf(s)
  const j2k = fmt.video === 'jpeg2000'
  // The versions this picture can have when the whole montage is exported; the chosen part (Part, Each panel) may rule them out.
  // A JPEG 2000 master has none (`j2kRequestProblem`).
  const versionOffer =
    j2k || versionsProblem(project, { scope: 'full' })
      ? []
      : [VERSION_720P, VERSION_VERTICAL, VERSION_SQUARE].filter((v) => !variantProblem(v, W, H))
  const versionsOff = versionOffer.length ? versionsProblem(project, { scope: d.scope, ...(equal ? { split: d.split } : {}) }) : null
  const versionChoices = versionsOff ? [] : versionOffer
  // Choices that no longer apply (a range, several scenes, a smaller size) are kept in the draft but not asked for.
  const versions = versionChoices.filter((c) => d.versions.some((v) => versionSuffix(v) === versionSuffix(c)))
  const burnIn = cleanBurnIn(d.burnIn)
  const request: ExportRequest = {
    scope: d.scope,
    range: usesRange ? range : undefined,
    panels: chosen,
    name: d.name,
    collision: d.collision,
    ...(equal ? { split: d.split } : {}),
    ...(versions.length ? { versions } : {}),
    ...(j2k ? { j2k: cleanJ2k(d.j2k) } : {}),
    ...(burnInActive(burnIn) ? { burnIn } : {})
  }
  const panelProblem = d.scope === 'panels' ? (panelFilesProblem(project) ?? (chosen?.length ? null : 'Choose at least one panel.')) : null
  const problem = !project.media.length
    ? 'Add media first.'
    : usesRange && !rangeOk
      ? `Choose a part between 0 and the end of the montage.`
      : (splitProblem ?? panelProblem ?? j2kRequestProblem(fmt, request))
  return { request, range, equal, usesRange, totalFrames, splitFrames, panels, picked, rangeOk, splitProblem, versionChoices, versionOffer, versionsOff, problem }
}

// ---------- The latest estimate (from the dialog while it is open, otherwise from the toolbar) ----------

export interface SharedEstimate {
  est: ExportEstimate | null
  error: string | null
  busy: boolean
  /** When `est` was worked out. */
  at: number
}

const EMPTY_ESTIMATE: SharedEstimate = { est: null, error: null, busy: false, at: 0 }
let shared: SharedEstimate = { ...EMPTY_ESTIMATE }

export function publishEstimate(patch: Partial<SharedEstimate>): void {
  shared = { ...shared, ...patch, ...(patch.est !== undefined ? { at: Date.now() } : {}) }
  emit()
}

export const useSharedEstimate = (): SharedEstimate => useSyncExternalStore(subscribe, () => shared)

let dialogOpen = false
/** While the export dialog is open it runs the estimate; the toolbar shows that one instead of making its own. */
export function setExportDialogOpen(v: boolean): void {
  if (v === dialogOpen) return
  dialogOpen = v
  emit()
}
export const useExportDialogOpen = (): boolean => useSyncExternalStore(subscribe, () => dialogOpen)
export const isExportDialogOpen = (): boolean => dialogOpen
