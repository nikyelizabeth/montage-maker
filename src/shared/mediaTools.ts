/**
 * Media tools (Convert + Split/Trim in one window): pure recipe model and lossless/re-encode decision.
 * UI lives in renderer MediaToolsView; encoders stay in existing convert/split jobs (no rewrite).
 */

import type { ConvertOp, ConvertSettings } from './convert'
import { convertSettingsForBuild, DEFAULT_CONVERT, GIF_NOT_IN_BUILD, gifConvertAvailable } from './convert'
import { resolveBuildProfile, type BuildProfileId } from './codecBackends'
import type { SplitSettings } from './split'

/** Wizard steps on the Media tools board (MediaToolsV2). */
export type MediaToolsStep = 'files' | 'cut' | 'output' | 'queue'

/** How the user opened the unified window (Home card / menu / page pill). */
export type MediaToolsEntry = 'convert' | 'split' | 'media-tools'

export type MediaToolsCutMode = 'none' | 'trim' | 'split' | 'both'

export type MediaToolsSplitBy = 'markers' | 'every' | 'size' | 'chapters' | 'silence'

export type MediaToolsAlsoMake = 'audio-wav' | 'aspect-9-16' | 'aspect-1-1' | 'aspect-16-9' | 'gif' | 'thumb'

export type MediaToolsOutputMode = 'keep' | 'convert'

export interface MediaToolsCut {
  mode: MediaToolsCutMode
  /** Inclusive trim start (seconds). */
  inSec: number
  /** Exclusive trim end (seconds); null = end of file. */
  outSec: number | null
  /** Explicit split points (seconds), when mode is split/both or splitBy is markers. */
  pointsSec: number[]
  splitBy: MediaToolsSplitBy
  /** Used when splitBy === 'every' (minutes). */
  everyMin: number
  /** Used when splitBy === 'size' (gigabytes). */
  maxSizeGb: number
}

export interface MediaToolsOutput {
  mode: MediaToolsOutputMode
  /** Convert op when mode === 'convert' (reuses shared/convert ops). */
  convertOp: ConvertOp
  alsoMake: MediaToolsAlsoMake[]
  keepMetadata: boolean
  captionsSrt: boolean
  chaptersFile: boolean
  normaliseLoudness: boolean
}

/** One saved or in-progress recipe (batch applies the same cut/output to many files). */
export interface MediaToolsRecipe {
  id: string
  name: string
  files: string[]
  cut: MediaToolsCut
  output: MediaToolsOutput
  /** Snapshot of convert settings when output.mode === 'convert' (full form lives in AppSettings.convert). */
  convert?: ConvertSettings
  /** Snapshot of split settings when cut is used (full form lives in the split store). */
  split?: SplitSettings
}

export const MEDIA_TOOLS_STEPS: readonly { id: MediaToolsStep; label: string; hint: string }[] = [
  { id: 'files', label: 'Files', hint: 'Drop or add media' },
  { id: 'cut', label: 'Cut (optional)', hint: 'Trim · split points' },
  { id: 'output', label: 'Output', hint: 'Keep format or convert' },
  { id: 'queue', label: 'Queue', hint: 'Export all' }
]

export const DEFAULT_MEDIA_TOOLS_CUT: MediaToolsCut = {
  mode: 'none',
  inSec: 0,
  outSec: null,
  pointsSec: [],
  splitBy: 'markers',
  everyMin: 10,
  maxSizeGb: 2
}

export const DEFAULT_MEDIA_TOOLS_OUTPUT: MediaToolsOutput = {
  mode: 'keep',
  convertOp: 'videoToMp4',
  alsoMake: [],
  keepMetadata: true,
  captionsSrt: false,
  chaptersFile: false,
  normaliseLoudness: false
}

export function emptyMediaToolsRecipe(name = 'Untitled recipe'): MediaToolsRecipe {
  return {
    id: `recipe-${Date.now().toString(36)}`,
    name,
    files: [],
    cut: { ...DEFAULT_MEDIA_TOOLS_CUT },
    output: { ...DEFAULT_MEDIA_TOOLS_OUTPUT, alsoMake: [] },
    convert: { ...DEFAULT_CONVERT }
  }
}

/** First step when opening from an existing Convert / Split entry point. */
export function initialStepForEntry(entry: MediaToolsEntry): MediaToolsStep {
  if (entry === 'convert') return 'output'
  if (entry === 'split') return 'cut'
  return 'files'
}

/** Build a recipe from the live convert + optional split settings (no I/O). */
export function buildRecipe(args: {
  name?: string
  files: string[]
  convert?: ConvertSettings
  split?: SplitSettings | null
  cutMode?: MediaToolsCutMode
  outputMode?: MediaToolsOutputMode
  alsoMake?: MediaToolsAlsoMake[]
}): MediaToolsRecipe {
  const convert = args.convert ? { ...args.convert } : { ...DEFAULT_CONVERT }
  const split = args.split ?? null
  const cutMode = args.cutMode ?? (split ? 'both' : convert.trimDuration != null || convert.trimStart > 0 ? 'trim' : 'none')
  const outputMode = args.outputMode ?? (convert.op === 'videoToMp4' && cutMode !== 'none' ? 'keep' : 'convert')
  const splitBy: MediaToolsSplitBy =
    split?.mode === 'every' ? 'every' : split?.mode === 'markers' ? 'markers' : DEFAULT_MEDIA_TOOLS_CUT.splitBy
  const cut: MediaToolsCut = {
    ...DEFAULT_MEDIA_TOOLS_CUT,
    mode: cutMode,
    inSec: convert.trimStart,
    outSec: convert.trimDuration != null ? convert.trimStart + convert.trimDuration : null,
    pointsSec: split ? [...split.markers] : [],
    splitBy,
    everyMin: split ? Math.max(1 / 60, split.every / 60) : DEFAULT_MEDIA_TOOLS_CUT.everyMin
  }
  return {
    id: `recipe-${Date.now().toString(36)}`,
    name: args.name ?? 'Untitled recipe',
    files: [...args.files],
    cut,
    output: {
      ...DEFAULT_MEDIA_TOOLS_OUTPUT,
      mode: outputMode,
      convertOp: convert.op,
      alsoMake: args.alsoMake ? [...args.alsoMake] : []
    },
    convert,
    split: split ?? undefined
  }
}

export interface LosslessDecision {
  /** Stream-copy / keep-format is safe. */
  lossless: boolean
  /** Short status for the Output panel. */
  label: string
  /** Longer reason shown beside the choice. */
  detail: string
  /** Suggested cut times snapped to keyframes when re-encode would otherwise be needed. */
  snapSuggestionSec?: number[]
}

const KEYFRAME_TOLERANCE_SEC = 0.05

/**
 * Decide keep-format (lossless) vs re-encode from asked cut times and known keyframe times.
 * Pure; the main process still runs the real probe/snap for the job.
 */
export function decideLossless(args: {
  wantKeepFormat: boolean
  cutTimesSec: number[]
  keyframeTimesSec: number[]
  toleranceSec?: number
}): LosslessDecision {
  if (!args.wantKeepFormat) {
    return {
      lossless: false,
      label: 'Needs re-encode',
      detail: 'Convert mode re-encodes to the chosen format and presets.'
    }
  }
  const tol = args.toleranceSec ?? KEYFRAME_TOLERANCE_SEC
  const keys = [...args.keyframeTimesSec].sort((a, b) => a - b)
  if (!keys.length) {
    return {
      lossless: false,
      label: 'Needs re-encode',
      detail: 'No keyframes were found, so cuts cannot be copied. Use Convert, or snap after a probe.'
    }
  }
  const snaps: number[] = []
  let allOnKeyframe = true
  for (const t of args.cutTimesSec) {
    let best = keys[0]
    let bestDist = Math.abs(t - best)
    for (const k of keys) {
      const d = Math.abs(t - k)
      if (d < bestDist) {
        best = k
        bestDist = d
      }
    }
    snaps.push(best)
    if (bestDist > tol) allOnKeyframe = false
  }
  if (allOnKeyframe) {
    return {
      lossless: true,
      label: 'No quality loss (fast)',
      detail: 'Cuts land on keyframes, so streams can be copied without re-encoding.'
    }
  }
  return {
    lossless: false,
    label: 'Needs re-encode',
    detail: 'Cut is not on a keyframe — snap to keyframe for a lossless copy, or convert.',
    snapSuggestionSec: snaps
  }
}

/** Apply a recipe's convert snapshot onto base convert settings (batch / saved recipes). */
export function applyRecipeConvert(base: ConvertSettings, recipe: MediaToolsRecipe, profile: BuildProfileId = resolveBuildProfile()): ConvertSettings {
  const c = recipe.convert ?? { ...DEFAULT_CONVERT, op: recipe.output.convertOp }
  // A saved recipe naming an op this build can't run (GIF in public-safe) gets the build's fallback op.
  return convertSettingsForBuild({
    ...base,
    ...c,
    op: recipe.output.mode === 'convert' ? recipe.output.convertOp : c.op,
    trimStart: recipe.cut.mode === 'none' ? c.trimStart : recipe.cut.inSec,
    trimDuration:
      recipe.cut.mode === 'none'
        ? c.trimDuration
        : recipe.cut.outSec == null
          ? null
          : Math.max(0, recipe.cut.outSec - recipe.cut.inSec)
  }, profile).settings
}

/** Next step in the wizard (clamped). */
export function nextStep(step: MediaToolsStep): MediaToolsStep {
  const i = MEDIA_TOOLS_STEPS.findIndex((s) => s.id === step)
  return MEDIA_TOOLS_STEPS[Math.min(MEDIA_TOOLS_STEPS.length - 1, Math.max(0, i + 1))]!.id
}

export function prevStep(step: MediaToolsStep): MediaToolsStep {
  const i = MEDIA_TOOLS_STEPS.findIndex((s) => s.id === step)
  return MEDIA_TOOLS_STEPS[Math.max(0, i - 1)]!.id
}

const MAX_SAVED_RECIPES = 20

/** Keep only plain recipe fields from prefs / IPC (unknown keys dropped). */
export function cleanMediaToolsRecipes(raw: unknown): MediaToolsRecipe[] {
  if (!Array.isArray(raw)) return []
  const out: MediaToolsRecipe[] = []
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue
    const r = row as Partial<MediaToolsRecipe>
    if (typeof r.id !== 'string' || typeof r.name !== 'string') continue
    const files = Array.isArray(r.files) ? r.files.filter((f): f is string => typeof f === 'string').slice(0, 200) : []
    const base = emptyMediaToolsRecipe(r.name)
    out.push({
      ...base,
      id: r.id.slice(0, 80),
      name: r.name.slice(0, 120),
      files,
      cut: {
        ...DEFAULT_MEDIA_TOOLS_CUT,
        ...(r.cut && typeof r.cut === 'object' ? r.cut : {}),
        pointsSec: Array.isArray(r.cut?.pointsSec) ? r.cut!.pointsSec.filter((n) => typeof n === 'number').slice(0, 200) : []
      },
      output: {
        ...DEFAULT_MEDIA_TOOLS_OUTPUT,
        ...(r.output && typeof r.output === 'object' ? r.output : {}),
        alsoMake: Array.isArray(r.output?.alsoMake) ? [...r.output!.alsoMake] : []
      },
      convert: r.convert && typeof r.convert === 'object' ? { ...DEFAULT_CONVERT, ...r.convert } : base.convert
    })
    if (out.length >= MAX_SAVED_RECIPES) break
  }
  return out
}

export function upsertSavedRecipe(list: MediaToolsRecipe[], recipe: MediaToolsRecipe): MediaToolsRecipe[] {
  const named = {
    ...recipe,
    id: recipe.id || `recipe-${Date.now().toString(36)}`,
    name: recipe.name.trim() || 'Saved recipe',
    files: [...recipe.files]
  }
  return [named, ...list.filter((x) => x.id !== named.id)].slice(0, MAX_SAVED_RECIPES)
}

/**
 * Optimal click path for trim + convert one file inside Media tools (MediaToolsV2).
 * Entry via Home/menu is outside the count when the window is already open; the wizard itself is ≤5.
 */
export function trimConvertClickPath(): readonly { id: string; label: string }[] {
  return [
    { id: 'add-file', label: 'Add or drop one file' },
    { id: 'cut-trim', label: 'Set trim / split on Cut' },
    { id: 'output', label: 'Open Output step' },
    { id: 'pick-convert', label: 'Choose Convert (or Keep format)' },
    { id: 'export', label: 'Export / Convert' }
  ] as const
}

export function trimConvertClickCount(): number {
  return trimConvertClickPath().length
}

/** Board regions that must stay visible together (MediaToolsV2 composition). */
export const MEDIA_TOOLS_REGIONS = ['files', 'cut', 'output', 'queue'] as const
export type MediaToolsRegion = (typeof MEDIA_TOOLS_REGIONS)[number]

export type MediaToolsSmartSuggestionId = 'scene' | 'silence' | 'chapters' | 'music'

export interface MediaToolsSmartSuggestion {
  id: MediaToolsSmartSuggestionId
  label: string
  /** When false, show the control disabled with `reason`. */
  available: boolean
  reason?: string
}

/**
 * Smart-split suggestion chips for the Cut strip.
 * Only suggestions with a real Split/Convert engine path are available; others stay honest-disabled.
 */
export function mediaToolsSmartSuggestions(): readonly MediaToolsSmartSuggestion[] {
  return [
    {
      id: 'scene',
      label: 'Scene change',
      available: false,
      reason: 'Scene-change detection is not wired into Split markers yet.'
    },
    {
      id: 'silence',
      label: 'Silence',
      available: false,
      reason: 'Silence detection is not wired into Split markers yet.'
    },
    {
      id: 'chapters',
      label: 'Chapters',
      available: false,
      reason: 'Chapter probe → markers is not built yet.'
    },
    {
      id: 'music',
      label: 'Music start',
      available: false,
      reason: 'Music-onset detection is not available in Media tools yet.'
    }
  ] as const
}

export type MediaToolsGapId = 'captionsSrt' | 'chaptersFile' | 'keepMetadata' | 'normaliseLoudness' | 'partBudget'

export interface MediaToolsGapControl {
  id: MediaToolsGapId
  label: string
  /** When false, checkbox stays disabled with `reason`. */
  available: boolean
  reason?: string
  /** Recipe field this maps to when available (partBudget is display-only from Split estimate). */
  field?: keyof MediaToolsOutput
}

/** GAPS Output checkboxes: wire when an engine exists; otherwise honest-disabled. */
export function mediaToolsGapControls(): readonly MediaToolsGapControl[] {
  return [
    {
      id: 'captionsSrt',
      label: 'Captions file (.srt) from speech',
      available: false,
      reason: 'Speech transcription is deferred; captions ship with that work.',
      field: 'captionsSrt'
    },
    {
      id: 'chaptersFile',
      label: 'Chapters file for YouTube',
      available: false,
      reason: 'Sidecar chapters writer is not built yet.',
      field: 'chaptersFile'
    },
    {
      id: 'keepMetadata',
      label: 'Keep original metadata',
      available: true,
      reason: 'Split/Trim copy already maps container metadata; preference is stored on the recipe for Convert follow-up.',
      field: 'keepMetadata'
    },
    {
      id: 'normaliseLoudness',
      label: 'Normalise loudness',
      available: false,
      reason: 'Loudness normalisation is not a Convert/Split job option yet.',
      field: 'normaliseLoudness'
    },
    {
      id: 'partBudget',
      label: 'Per-part size / time / disk',
      available: true,
      reason: 'Shown from the live Split/Trim estimate when a file is open.'
    }
  ] as const
}

/** One named Output row for a planned Cut part (board Per part block). */
export interface MediaToolsPartRow {
  index: number
  label: string
  durationSec: number
  durationLabel: string
  sizeBytes: number
  sizeLabel: string
  /** `fast` when estimate is copy/lossless; otherwise `precise`. */
  modeLabel: 'fast' | 'precise'
}

/**
 * Named per-part size/time rows for Output. Sizes share the estimate mid bytes by duration.
 * Returns [] when Cut has no planned pieces yet.
 */
export function mediaToolsPartRows(
  planned: ReadonlyArray<{ index: number; at: number; to: number }>,
  estimate: { size: { mid: number }; seconds: number; copy: boolean } | null | undefined,
  formatSize: (bytes: number) => string,
  formatDur: (seconds: number) => string
): MediaToolsPartRow[] {
  if (!planned.length) return []
  const totalSec = planned.reduce((n, p) => n + Math.max(0, p.to - p.at), 0)
  const totalBytes = estimate?.size.mid ?? 0
  const modeLabel: 'fast' | 'precise' = estimate?.copy ? 'fast' : 'precise'
  return planned.map((p, i) => {
    const durationSec = Math.max(0, p.to - p.at)
    const sizeBytes = totalSec > 0 && totalBytes > 0 ? (totalBytes * durationSec) / totalSec : 0
    const n = (Number.isInteger(p.index) ? p.index : i) + 1
    return {
      index: n,
      label: `Part ${n}`,
      durationSec,
      durationLabel: formatDur(durationSec),
      sizeBytes,
      sizeLabel: sizeBytes > 0 ? formatSize(sizeBytes) : '—',
      modeLabel
    }
  })
}

export interface AlsoMakeInfo {
  id: MediaToolsAlsoMake
  label: string
  /** Convert settings to queue, or null when no engine exists. */
  settings: ConvertSettings | null
  reason?: string
}

/** Map an “Also make” chip to an existing Convert op (null = honest-disabled). */
export function alsoMakeInfo(id: MediaToolsAlsoMake, base: ConvertSettings, profile: BuildProfileId = resolveBuildProfile()): AlsoMakeInfo {
  const trim = {
    trimStart: base.trimStart,
    trimDuration: base.trimDuration
  }
  switch (id) {
    case 'audio-wav':
      return {
        id,
        label: 'Audio only (WAV)',
        settings: { ...base, ...trim, op: 'extractAudio', audioFormat: 'wav', audioCopy: false }
      }
    case 'aspect-9-16':
      return {
        id,
        label: '9:16 clip',
        settings: { ...base, ...trim, op: 'resizeVideo', maxWidth: 1080, maxHeight: 1920, allowUpscale: false },
        reason: 'Fits inside 1080×1920 (no crop/reframe engine yet).'
      }
    case 'aspect-1-1':
      return {
        id,
        label: '1:1 clip',
        settings: { ...base, ...trim, op: 'resizeVideo', maxWidth: 1080, maxHeight: 1080, allowUpscale: false },
        reason: 'Fits inside 1080×1080 (no crop/reframe engine yet).'
      }
    case 'aspect-16-9':
      return {
        id,
        label: '16:9 clip',
        settings: { ...base, ...trim, op: 'resizeVideo', maxWidth: 1920, maxHeight: 1080, allowUpscale: false },
        reason: 'Fits inside 1920×1080 (no crop/reframe engine yet).'
      }
    case 'gif':
      if (!gifConvertAvailable(profile)) return { id, label: 'GIF', settings: null, reason: GIF_NOT_IN_BUILD }
      return {
        id,
        label: 'GIF',
        settings: {
          ...base,
          ...trim,
          op: 'videoToGif',
          gifMaxDuration: base.trimDuration != null && base.trimDuration > 0 ? base.trimDuration : base.gifMaxDuration
        }
      }
    case 'thumb':
      return {
        id,
        label: 'Thumbnail',
        settings: null,
        reason: 'Still-frame thumbnail convert is not a Convert op yet — use Player › set as thumbnail for Library.'
      }
  }
}

/** All Also-make chips with settings resolved against the current convert snapshot. */
export function alsoMakeCatalog(base: ConvertSettings, profile: BuildProfileId = resolveBuildProfile()): AlsoMakeInfo[] {
  return (['audio-wav', 'aspect-9-16', 'aspect-1-1', 'aspect-16-9', 'gif', 'thumb'] as const).map((id) => alsoMakeInfo(id, base, profile))
}
