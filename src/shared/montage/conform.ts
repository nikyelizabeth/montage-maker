/**
 * High-fps slow-motion conform (CE-slowmo-conform): place a faster source (60/120/240 …)
 * in a lower-fps project and play at fps_project/fps_source so every source frame is shown
 * instead of dropping frames. Pure helpers; preview and export both use `speed.ts` remapping.
 *
 * Codex decision: SPEED_MIN (0.25) stays for manual speed. Speeds below that are allowed only
 * when Remap.conform is set (e.g. 240→24 = 0.1). Conform is offered only when the source is
 * faster than the project (slow motion); VFR sources are refused.
 */

import { clampConformSpeed, CONFORM_SPEED_MIN, SPEED_MAX, type Remap } from './speed'

/** Rates the product tests and UI expect to recognise (probe may round to two decimals). */
export const CONFORM_SOURCE_RATES: readonly number[] = [23.976, 24, 25, 29.97, 30, 59.94, 60, 120, 240]

/** Probe / library facts needed to decide whether conform is legal. */
export interface ConformSource {
  /** Average frame rate from probe / asset (null/≤0: unknown). */
  fps: number | null | undefined
  /** Average and declared rates differ — refuse (frame stepping would be approximate). */
  vfr?: boolean
  /** Media kind; only videos conform. */
  kind?: string
}

/** Why conform cannot run, or null when it can. */
export function conformRefusal(projectFps: number, source: ConformSource): string | null {
  if (source.kind && source.kind !== 'video') return 'Conform applies to videos.'
  if (source.vfr) return 'Variable frame rate sources can’t be conformed; use a constant-frame-rate copy.'
  const src = Number(source.fps)
  const proj = Number(projectFps)
  if (!Number.isFinite(src) || src <= 0) return 'Source frame rate is unknown; probe the file first.'
  if (!Number.isFinite(proj) || proj <= 0) return 'Project frame rate is invalid.'
  if (src <= proj + 1e-6) return 'Source is not faster than the project rate; nothing to conform.'
  const speed = conformSpeed(proj, src)
  if (speed < CONFORM_SPEED_MIN - 1e-9) return `Conform speed would be below ${CONFORM_SPEED_MIN}×; use a closer pair of rates.`
  if (speed > SPEED_MAX + 1e-9) return `Conform speed would be above ${SPEED_MAX}×.`
  return null
}

/** Playback factor: project_fps / source_fps (e.g. 24/120 = 0.2). */
export function conformSpeed(projectFps: number, sourceFps: number): number {
  const proj = Number(projectFps)
  const src = Number(sourceFps)
  if (!Number.isFinite(proj) || !Number.isFinite(src) || src <= 0) return 1
  return clampConformSpeed(proj / src)
}

/** Fields to pass to setClipSpeed / clip.set for a conform. */
export function conformChange(projectFps: number, sourceFps: number): { speed: number; conform: true } {
  return { speed: conformSpeed(projectFps, sourceFps), conform: true }
}

/** Clear conform and restore real-time playback (speed 1). */
export function realtimeChange(): { speed: 1; conform: false } {
  return { speed: 1, conform: false }
}

/** Whether the remap was set by conform (badge / inspector). */
export const isConformed = (c: Remap): boolean => !!c.conform && !c.freeze
