/**
 * Pure helpers extracted from main/jobs.ts (ARCH-complexity-main-jobs-ts).
 * No FFmpeg, disk, Electron, or job queue — covering tests load this module alone.
 */
import type { Project } from '../shared/types'
import type { StageId } from '../shared/estimate'
import { CRITICAL_FREE } from '../shared/estimate'

/** User-facing error when unexpected inputs include locked protected Library items. */
export function lockedProtectedInputsMessage(locked: number): string {
  return `${locked} protected item${locked > 1 ? 's' : ''} can’t be read: ${locked > 1 ? 'their folder is' : 'its folder is'} locked, or ${locked > 1 ? 'they were' : 'it was'} removed from the Library.`
}

/** User-facing error when inputs are missing/corrupt and not already skipped. */
export function unexpectedInputsMessage(count: number, sampleBasename: string): string {
  return `${count} input file${count > 1 ? 's are' : ' is'} missing or unreadable (e.g. ${sampleBasename}). Open the render dialog to skip or relink them.`
}

/** Overlay layerMedia paths in `bad` are marked missing so the picture still renders. */
export function projectMarkingBadOverlays<T extends Pick<Project, 'layerMedia'>>(project: T, bad: Set<string>): T {
  if (!project.layerMedia?.some((m) => bad.has(m.path))) return project
  return { ...project, layerMedia: project.layerMedia.map((m) => (bad.has(m.path) ? { ...m, missing: true } : m)) }
}

/** True when any batch finished earlier, or the job started more than 1 s before this run began. */
export function renderJobWasResumed(
  batches: { status: string }[],
  startedAt: number | undefined,
  begun: number
): boolean {
  return batches.some((b) => b.status === 'done') || (startedAt !== undefined && startedAt < begun - 1000)
}

/** Progress label for one render batch (panel vs video index). */
export function batchRunLabel(batch: { panel?: { panel: number }; index: number }): string {
  return batch.panel ? `Panel ${batch.panel.panel + 1}` : `Video ${batch.index + 1}`
}

/**
 * Safe disk-pause (clips keep writing) only when unprotected, still preparing, and above half the critical free threshold.
 * Protected privateDir runs always stop so private files are removed and remade on resume.
 */
export function spacePauseIsSafe(privateDir: string | undefined, phase: StageId | undefined, free: number): boolean {
  return !privateDir && (phase === undefined || phase === 'prepare') && free >= CRITICAL_FREE / 2
}

/** Exact space-pause / stop copy used by the disk monitor (private vs safe vs mid-encode). */
export function spacePauseErrorMessage(opts: {
  privateDir: string | undefined
  safe: boolean
  drive: string
  freeMb: number
}): string {
  const { privateDir, safe, drive, freeMb: mb } = opts
  if (privateDir) {
    return `Stopped safely: ${drive} is almost full (${mb} MB free). Files made from protected content were removed and are made again when you resume. Free up space or choose another output folder, then resume.`
  }
  if (safe) {
    return `Paused: ${drive} is almost full (${mb} MB free). Clips already prepared are kept. Free up space or choose another output folder, then resume.`
  }
  return `Stopped safely: ${drive} is almost full (${mb} MB free). The unfinished video was removed; prepared clips and finished scenes are kept. Free up space or choose another output folder, then resume.`
}

/** Scale later batches' estimates after a HW→CPU encoder retry (clamped 0.5–10). */
export function laterScaleFromEta(oldTotal: number, nowTotal: number): number {
  if (oldTotal <= 0) return 1
  return Math.max(0.5, Math.min(10, nowTotal / oldTotal))
}

/** ETA note after a stage falls back to the CPU encoder. */
export function cpuRetryEtaNote(stage: string, fromLabel: string): string {
  return `Estimated again: ${fromLabel} failed, so the CPU ${stage === 'segments' ? 'prepares the clips' : 'does the final encode'}.`
}
