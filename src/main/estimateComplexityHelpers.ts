/**
 * Pure helpers extracted from main/estimate.ts (ARCH-complexity-main-estimate-ts).
 * No FFmpeg, disk, Electron, or render graph — covering tests load this module alone.
 */
import type { BatchEstimate, BatchWorkload, Range, Role, Volume } from '../shared/estimate'
import type { RenderPart } from '../shared/jobs'
import { extraMediaPaths } from '../shared/montage/background'
import type { Project } from '../shared/types'

export interface DriveInfoLike {
  id: string
  name: string
  free: number | null
}

/** Media, audio and overlay paths a project may need signatures for (same as overlays.overlayPaths). */
export function projectInputPaths(p: Pick<Project, 'media' | 'audio' | 'layerMedia' | 'arrangement' | 'render'>): string[] {
  return [...p.media.map((m) => m.path), ...p.audio.map((a) => a.path), ...extraMediaPaths(p)]
}

/** Label shown for one estimate batch row (panel / parts / multi-video / single). */
export function snapshotBatchLabel(
  b: { panel?: { panel: number }; parts?: unknown[] },
  workloadIndex: number,
  totalBatches: number
): string {
  return b.panel ? `Panel ${b.panel.panel + 1}` : b.parts ? `${b.parts.length} parts` : totalBatches > 1 ? `Video ${workloadIndex + 1}` : 'Video'
}

/** Merge a role onto the volume list; the same volume id counts once. */
export function mergeDriveRole(volumes: Volume[], roleVolume: Record<Role, string>, role: Role, d: DriveInfoLike): void {
  roleVolume[role] = d.id
  const v = volumes.find((x) => x.id === d.id)
  if (v) v.roles.push(role)
  else volumes.push({ id: d.id, name: d.name, roles: [role], free: d.free })
}

/** Sum a Range field across batch rows. */
export function sumBatchRanges(batches: BatchEstimate[], pick: (b: BatchEstimate) => Range): Range {
  return batches.reduce((t, b) => {
    const r = pick(b)
    return { low: t.low + r.low, mid: t.mid + r.mid, high: t.high + r.high }
  }, { low: 0, mid: 0, high: 0 })
}

/** Peak space across drives, and the extra above finished-output size. */
export function peakAndExtra(needs: { need: Range }[], size: Range): { peak: Range; extra: Range } {
  const peak = needs.reduce((t, n) => ({ low: t.low + n.need.low, mid: t.mid + n.need.mid, high: t.high + n.need.high }), { low: 0, mid: 0, high: 0 })
  return {
    peak,
    extra: { low: Math.max(0, peak.low - size.low), mid: Math.max(0, peak.mid - size.mid), high: Math.max(0, peak.high - size.high) }
  }
}

/** User-facing notes for missing files, provisional encoder, encryption, GPU/filter pace, parts, shared clips. */
export function estimateNotes(opts: {
  missing: number
  provisional: boolean
  encoderError?: string
  encrypted: boolean
  w0: BatchWorkload | undefined
  compose: BatchEstimate['stages'][number] | undefined
  parts: RenderPart[] | undefined
  sharedSegments: boolean
  aheadRenders: number
}): string[] {
  const notes: string[] = []
  if (opts.missing) notes.push(`${opts.missing.toLocaleString('en-US')} file${opts.missing === 1 ? '' : 's'} couldn't be found; the export will list them first.`)
  if (opts.provisional) notes.push('The format tests are still running, so the encoder (and the estimate) may still change.')
  if (opts.encoderError) notes.push(opts.encoderError)
  if (opts.encrypted) notes.push('Encryption is on: the render cache is emptied after each export, so prepared clips are only reused within one export.')
  const { w0, compose } = opts
  if (w0 && w0.finalEncoder !== 'x264' && compose?.split?.bound === 'filter' && compose.mid > 5) {
    notes.push(`The graphics card encodes, but laying out ${w0.panels > 1 ? `${w0.panels} panels` : 'the picture'} runs on the CPU and sets the pace.`)
  }
  if (opts.parts && w0) {
    notes.push(
      `${opts.parts.length.toLocaleString('en-US')} parts of about ${(w0.outFrames / opts.parts.length / w0.fps).toFixed(1)} s each: the picture is composed once, then each part gets its sound and is checked on its own. Finished parts are kept if the export stops.`
    )
  }
  if (opts.sharedSegments) {
    notes.push(
      opts.aheadRenders
        ? 'Clips this export shares with its other videos or with exports queued ahead are prepared once, by whichever runs first, and counted once.'
        : 'Clips shared between the videos of this export are prepared once and counted once.'
    )
  }
  return notes
}
