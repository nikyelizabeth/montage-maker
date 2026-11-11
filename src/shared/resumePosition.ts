/**
 * Home resume-at frame/bar (UX-home-today-round4).
 * Pure parse/format. Positions live in UI prefs / localStorage — never in the project file.
 */
import type { WorkspaceMode } from './workspaceMode'

export type ResumeKind = WorkspaceMode

export interface ResumePosition {
  file: string
  kind: ResumeKind
  /** Video / Music Video timeline seconds (when recorded). */
  seconds?: number
  /** Music / Music Video music playhead in samples (when recorded). */
  samples?: number
  sampleRate?: number
  /** Optional bar/beat captured with a tempo map (never invented). */
  bar?: number
  beat?: number
  /** Video frame index when fps was known at record time. */
  frame?: number
  /** Epoch ms when this position was recorded. */
  at: number
}

const KINDS = new Set<ResumeKind>(['video', 'music', 'combined'])

function finiteNonNeg(n: unknown): number | undefined {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : undefined
}

/** Repair one stored position; null when unusable (no file / kind / measurable position). */
export function repairResumePosition(v: unknown): ResumePosition | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const file = typeof o.file === 'string' ? o.file : ''
  const kind = typeof o.kind === 'string' && KINDS.has(o.kind as ResumeKind) ? (o.kind as ResumeKind) : null
  if (!file || !kind) return null
  const seconds = finiteNonNeg(o.seconds)
  const samples = finiteNonNeg(o.samples)
  const sampleRate = finiteNonNeg(o.sampleRate)
  const bar = finiteNonNeg(o.bar)
  const beat = finiteNonNeg(o.beat)
  const frame = finiteNonNeg(o.frame)
  const at = typeof o.at === 'number' && Number.isFinite(o.at) ? o.at : 0
  const hasPos =
    (typeof seconds === 'number' && seconds > 0) ||
    (typeof samples === 'number' && samples > 0) ||
    (typeof frame === 'number' && frame > 0) ||
    (typeof bar === 'number' && bar > 0)
  if (!hasPos) return null
  return { file, kind, seconds, samples, sampleRate, bar, beat, frame, at }
}

export function parseResumeMap(raw: string | null): Record<string, ResumePosition> {
  if (!raw) return {}
  try {
    const v: unknown = JSON.parse(raw)
    if (!v || typeof v !== 'object') return {}
    const out: Record<string, ResumePosition> = {}
    for (const [k, entry] of Object.entries(v as Record<string, unknown>)) {
      const r = repairResumePosition({ ...(entry as object), file: k })
      if (r) out[k] = r
    }
    return out
  } catch {
    return {}
  }
}

/** Button / subtitle label when a real position exists; null when nothing to resume to. */
export function resumeActionLabel(pos: ResumePosition | null | undefined): string | null {
  if (!pos) return null
  if (typeof pos.bar === 'number' && pos.bar > 0) {
    const beat = typeof pos.beat === 'number' && pos.beat > 0 ? ` | ${Math.floor(pos.beat)}` : ''
    return `Resume at bar ${Math.floor(pos.bar)}${beat}`
  }
  if (typeof pos.frame === 'number' && pos.frame > 0) return `Resume at frame ${Math.floor(pos.frame)}`
  if (typeof pos.seconds === 'number' && pos.seconds > 0) {
    const m = Math.floor(pos.seconds / 60)
    const s = pos.seconds - m * 60
    return `Resume at ${m}:${s.toFixed(2).padStart(5, '0')}`
  }
  if (typeof pos.samples === 'number' && pos.samples > 0 && typeof pos.sampleRate === 'number' && pos.sampleRate > 0) {
    const sec = pos.samples / pos.sampleRate
    const m = Math.floor(sec / 60)
    const s = sec - m * 60
    return `Resume at ${m}:${s.toFixed(2).padStart(5, '0')}`
  }
  return null
}

/** One-line status under the Continue name (board: "… · bar 43 | 3 · …"). */
export function resumeStatusLine(pos: ResumePosition | null | undefined): string | null {
  if (!pos) return null
  if (typeof pos.bar === 'number' && pos.bar > 0) {
    const beat = typeof pos.beat === 'number' && pos.beat > 0 ? ` | ${Math.floor(pos.beat)}` : ''
    return `bar ${Math.floor(pos.bar)}${beat}`
  }
  if (typeof pos.frame === 'number' && pos.frame > 0) return `frame ${Math.floor(pos.frame)}`
  return resumeActionLabel(pos)?.replace(/^Resume at /, '') ?? null
}
