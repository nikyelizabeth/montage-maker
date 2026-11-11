/**
 * Home project health badges (UX-home-today-round4).
 * Pure: derives a badge only from real project state (same signals as projectNextStep).
 * Never invents "healthy" for unread / unknown projects — callers must pass a real snapshot.
 */
import {
  unfinishedCompLanes,
  type NextStepKind,
  type ProjectNextStepInput,
  projectNextStep
} from './projectNextStep'

export type HealthTone = 'ok' | 'warn' | 'info'

export interface ProjectHealth {
  status: Exclude<NextStepKind, 'up-to-date'> | 'healthy'
  label: string
  tone: HealthTone
}

function missingClipLabel(input: ProjectNextStepInput): string {
  let n = 0
  for (const m of input.media ?? []) if (m?.missing) n++
  for (const m of input.layerMedia ?? []) if (m?.missing) n++
  for (const a of input.audio ?? []) if (a?.missing) n++
  if (n <= 0) return 'missing media'
  return n === 1 ? '1 missing clip' : `${n} missing clips`
}

/**
 * Health badge for a project that was actually inspected.
 * Priority matches projectNextStep; up-to-date snapshots become "healthy".
 */
export function projectHealth(input: ProjectNextStepInput): ProjectHealth {
  const step = projectNextStep(input)
  if (step.kind === 'missing-media') {
    return { status: 'missing-media', label: missingClipLabel(input), tone: 'warn' }
  }
  if (step.kind === 'comp') {
    const unfinished = input.music ? unfinishedCompLanes(input.music) : []
    const name = unfinished[0]?.trackName
    return {
      status: 'comp',
      label: name ? `unsaved ${name} stems` : 'unsaved stems',
      tone: 'warn'
    }
  }
  if (step.kind === 'coverage') {
    return { status: 'coverage', label: step.label, tone: 'warn' }
  }
  if (step.kind === 'export') {
    return { status: 'export', label: step.label, tone: 'info' }
  }
  if (step.kind === 'suggestion') {
    return { status: 'suggestion', label: step.label, tone: 'info' }
  }
  return { status: 'healthy', label: 'healthy', tone: 'ok' }
}

/**
 * Badge from a cached Today / next-step row (no full project reload).
 * Only call when the row was derived from a real snapshot (`rememberTodayStep`).
 */
export function healthFromNextStep(kind: NextStepKind, label: string): ProjectHealth {
  if (kind === 'missing-media') {
    const m = /^(\d+)\s+missing media$/.exec(label)
    if (m) {
      const n = Number(m[1])
      return { status: 'missing-media', label: n === 1 ? '1 missing clip' : `${n} missing clips`, tone: 'warn' }
    }
    return { status: 'missing-media', label: 'missing clips', tone: 'warn' }
  }
  if (kind === 'comp') {
    const m = /^finish\s+(.+)\s+comp$/i.exec(label)
    return { status: 'comp', label: m ? `unsaved ${m[1]} stems` : 'unsaved stems', tone: 'warn' }
  }
  if (kind === 'coverage') return { status: 'coverage', label, tone: 'warn' }
  if (kind === 'export') return { status: 'export', label, tone: 'info' }
  if (kind === 'suggestion') return { status: 'suggestion', label, tone: 'info' }
  return { status: 'healthy', label: 'healthy', tone: 'ok' }
}

/** Modes product surface is not shipped; Home must not show mode badges until this is true. */
export const HOME_MODE_BADGES_ENABLED = false
