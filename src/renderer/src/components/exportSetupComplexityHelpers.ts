/** Pure helpers extracted from ExportSetup.tsx (ARCH-complexity-renderer-src-components-ExportSetup-tsx). */
import { cleanAudio, defaultAudio, type AudioContainer, type AudioQuality } from '../../../shared/audioQuality'
import { parseResolution } from '../../../shared/montage/layouts'
import { RESOLUTION_PRESETS } from '../../../shared/outputLimits'
import { formatTestId, type ExportFormat } from '../../../shared/exportFormats'
import type { AdvancedSectionId } from '../../../shared/exportGoals'
import type { EncoderKind, OutputQuality, PerfSnapshot } from '../../../shared/perf'
import type { ExportPreset, Resolution } from '../../../shared/types'
import type { SpaceStatus } from '../../../shared/estimate'

export type Orientation = 'landscape' | 'ultrawide' | 'vertical' | 'square'

export const EXPORT_SIZES = [720, 1080, 1440, 2160] as const
export const EXPORT_SIZE_LABELS: Record<number, string> = { 720: '720p', 1080: '1080p', 1440: '1440p', 2160: '4K' }
export const EXPORT_ULTRAWIDE = RESOLUTION_PRESETS.filter((p) => p.group === 'ultrawide')
export const EXPORT_CUSTOM = 'custom'

export function sizeOf(o: Orientation, short: number): Resolution {
  const long = Math.round((short * 16) / 9)
  return (o === 'landscape' ? `${long}x${short}` : o === 'vertical' ? `${short}x${long}` : `${short}x${short}`) as Resolution
}

export function orientationOf(res: string): { orientation: Orientation; short: number } {
  const [w, h] = parseResolution(res)
  return { orientation: w === h ? 'square' : w / h >= 2.2 ? 'ultrawide' : w > h ? 'landscape' : 'vertical', short: Math.min(w, h) }
}

/** The preset sizes offered for an orientation. */
export function sizesFor(o: Orientation): { id: Resolution; label: string }[] {
  if (o === 'ultrawide') return EXPORT_ULTRAWIDE.map((p) => ({ id: p.id, label: p.label }))
  return EXPORT_SIZES.map((n) => ({ id: sizeOf(o, n), label: `${EXPORT_SIZE_LABELS[n]} (${sizeOf(o, n).replace('x', '×')})` }))
}

/** The encoder the final encode will most likely use, for the quality detail. */
export function likelyEncoder(f: ExportFormat, perf: PerfSnapshot | null): EncoderKind {
  const planned = perf?.budget.encoder
  if (f.video === 'av1') return 'nvenc'
  if (!planned || planned.kind === 'x264') return 'x264'
  if (f.video === 'h264') return planned.kind
  return perf?.hardware.formatTests?.some((t) => t.ok && t.id === formatTestId(f.id, planned.testId)) ? planned.kind : 'x264'
}

/** File basename for export target list rows. */
export function exportFileBase(f: string): string {
  return f.split(/[\\/]/).pop() ?? f
}

/** True when cleaned `q` equals the current export audio. */
export function sameExportAudio(container: AudioContainer, q: AudioQuality, audio: AudioQuality): boolean {
  return JSON.stringify(cleanAudio(container, q)) === JSON.stringify(audio)
}

/** Saved preset that matches the current Advanced format/quality/size/fps/audio/hdr. */
export function findMatchingExportPreset(
  presets: ExportPreset[],
  opts: {
    formatId: string
    quality: OutputQuality
    resolution: string
    fps: number
    audio: AudioQuality
    hdr: unknown
    container: AudioContainer
  }
): ExportPreset | undefined {
  return presets.find(
    (p) =>
      p.format === opts.formatId &&
      p.quality === opts.quality &&
      p.resolution === opts.resolution &&
      p.fps === opts.fps &&
      sameExportAudio(opts.container, p.audio ?? defaultAudio(opts.container), opts.audio) &&
      JSON.stringify(p.hdr ?? null) === JSON.stringify(opts.hdr)
  )
}

/** Attention marks on Advanced section nav rows. */
export function exportAttentionFlags(opts: {
  formatOk: boolean
  sizeBlocked: boolean
  hdrProblem: string | null | undefined
  problem: string | null | undefined
  targetsError: string | null | undefined
  targetIssue: string | null | undefined
}): Partial<Record<AdvancedSectionId, boolean>> {
  return {
    format: !opts.formatOk,
    video: opts.sizeBlocked,
    colour: !!opts.hdrProblem,
    range: !!opts.problem,
    after: !!opts.targetsError || !!opts.targetIssue
  }
}

/** Primary Export button disabled gate (disk space is separate). */
export function exportIsBlocked(opts: {
  problem: string | null | undefined
  hdrProblem: string | null | undefined
  formatOk: boolean
  sizeBlocked: boolean
  hasTargets: boolean
  targetsError: string | null | undefined
  targetIssue: string | null | undefined
}): boolean {
  return !!opts.problem || !!opts.hdrProblem || !opts.formatOk || opts.sizeBlocked || !opts.hasTargets || !!opts.targetsError || !!opts.targetIssue
}

/** Title / reason string for the primary Export button. */
export function exportWhyText(opts: {
  space: SpaceStatus | null
  problem: string | null | undefined
  formatOk: boolean
  formatChecking: boolean
  formatReason: string | undefined
  sizeBlocked: boolean
  sizeProblem: string | null | undefined
  targetsError: string | null | undefined
  targetIssue: string | null | undefined
  hasTargets: boolean
}): string {
  if (opts.space === 'insufficient') return 'There isn’t enough disk space for this export (see above).'
  if (opts.problem) return opts.problem
  if (!opts.formatOk) {
    return opts.formatChecking
      ? 'The chosen format is still being checked on this computer.'
      : `The chosen format can’t be made on this computer: ${opts.formatReason ?? ''}`
  }
  if (opts.sizeBlocked) return opts.sizeProblem!
  if (opts.targetsError) return opts.targetsError
  if (opts.targetIssue) return opts.targetIssue
  if (!opts.hasTargets) return 'Working out the file names…'
  return 'Checks the files can be read, then adds this export to the Jobs queue'
}

/** Encoder shown in quality detail / tech summary when a size limit forces CPU. */
export function encoderUsedForLimits(sizeProblem: string | null | undefined, encoder: EncoderKind): EncoderKind {
  return sizeProblem ? 'x264' : encoder
}

/**
 * Burn-in watermark Size / Opacity are edited in percent but stored as 0–1 fractions. An empty or invalid entry
 * keeps the previous value (never a silent 0 = invisible watermark); valid entries clamp to [minPct, maxPct].
 */
export function watermarkPercentToFraction(pct: unknown, prev: number, minPct: number, maxPct: number): number {
  const n = typeof pct === 'string' ? (pct.trim() === '' ? NaN : Number(pct)) : typeof pct === 'number' ? pct : NaN
  if (!Number.isFinite(n)) return prev
  return Math.round(Math.min(maxPct, Math.max(minPct, n))) / 100
}

/** Stored 0–1 fraction shown as a whole percent. */
export function watermarkFractionToPercent(f: number): number {
  return Math.round(f * 100)
}
