/** D11: background work settings and the pure rules around them (no Electron here, so they are unit-tested). */
import type { JobSummary } from './jobs'
import { BRAND_NAME } from './brand'

export type JobKind = 'render' | 'convert' | 'split' | 'extract'
export const JOB_KINDS: readonly JobKind[] = ['render', 'convert', 'split', 'extract']
export const KIND_LABEL: Record<JobKind, string> = { render: 'Exports', convert: 'Conversions', split: 'Split / Trim', extract: 'Downloads' }

export type FinishAction = 'nothing' | 'quit' | 'sleep'
export type CloseBehavior = 'ask' | 'background' | 'quit'

export interface DoneActions {
  notify: boolean
  sound: boolean
  openFolder: boolean
  openLibrary: boolean
  then: FinishAction
}

export interface BackgroundSettings {
  closeBehavior: CloseBehavior
  hiddenTypes: Record<JobKind, boolean>
  restoreWhenDone: boolean
  keepAwake: boolean
  queueWhileLocked: 'finish-current' | 'continue'
  countdown: number
  done: Record<JobKind, DoneActions>
}

export const COUNTDOWN_MIN = 10
export const COUNTDOWN_MAX = 600

const DEFAULT_DONE: DoneActions = { notify: true, sound: false, openFolder: false, openLibrary: false, then: 'nothing' }

export function defaultBackground(): BackgroundSettings {
  const each = <T,>(v: () => T): Record<JobKind, T> => ({ render: v(), convert: v(), split: v(), extract: v() })
  return {
    closeBehavior: 'ask',
    hiddenTypes: each(() => true),
    restoreWhenDone: true,
    keepAwake: true,
    queueWhileLocked: 'finish-current',
    countdown: 60,
    done: each(() => ({ ...DEFAULT_DONE }))
  }
}

const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d)

/** Saved values are checked one by one; anything unknown falls back to the safe default. `encrypted` forces the queue to wait while locked. */
export function normalizeBackground(raw: unknown, encrypted = false): BackgroundSettings {
  const d = defaultBackground()
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const out = defaultBackground()
  if (r['closeBehavior'] === 'background' || r['closeBehavior'] === 'quit' || r['closeBehavior'] === 'ask') out.closeBehavior = r['closeBehavior']
  out.restoreWhenDone = bool(r['restoreWhenDone'], d.restoreWhenDone)
  out.keepAwake = bool(r['keepAwake'], d.keepAwake)
  out.queueWhileLocked = r['queueWhileLocked'] === 'continue' && !encrypted ? 'continue' : 'finish-current'
  const c = Number(r['countdown'])
  out.countdown = Number.isFinite(c) ? Math.min(COUNTDOWN_MAX, Math.max(COUNTDOWN_MIN, Math.round(c))) : d.countdown
  const ht = (r['hiddenTypes'] && typeof r['hiddenTypes'] === 'object' ? r['hiddenTypes'] : {}) as Record<string, unknown>
  const dn = (r['done'] && typeof r['done'] === 'object' ? r['done'] : {}) as Record<string, Record<string, unknown> | undefined>
  for (const k of JOB_KINDS) {
    out.hiddenTypes[k] = bool(ht[k], true)
    const s = dn[k] ?? {}
    const then = s['then']
    out.done[k] = {
      notify: bool(s['notify'], DEFAULT_DONE.notify),
      sound: bool(s['sound'], DEFAULT_DONE.sound),
      openFolder: bool(s['openFolder'], DEFAULT_DONE.openFolder),
      openLibrary: bool(s['openLibrary'], DEFAULT_DONE.openLibrary),
      then: then === 'quit' || then === 'sleep' ? then : 'nothing'
    }
  }
  return out
}

export const kindOf = (type: JobSummary['type']): JobKind => (type === 'convert' || type === 'split' || type === 'extract' ? type : 'render')

type Brief = Pick<JobSummary, 'id' | 'type' | 'status'>

/** Running or waiting for a turn: work that is going on (a paused job is waiting for the person). */
export const isBusy = (s: Brief): boolean => s.status === 'running' || s.status === 'queued'

export function activeCount(list: Brief[]): number {
  return list.filter(isBusy).length
}

export interface HideCheck {
  ok: boolean
  reason?: string
}

/** Hiding needs work to hide for and every busy type to be allowed to run hidden. */
export function canHide(list: Brief[], s: BackgroundSettings): HideCheck {
  const busy = list.filter(isBusy)
  if (!busy.length) return { ok: false, reason: 'Nothing is running, so there is nothing to keep going in the background.' }
  const denied = [...new Set(busy.map((j) => kindOf(j.type)).filter((k) => !s.hiddenTypes[k]))]
  if (denied.length) return { ok: false, reason: `${denied.map((k) => KIND_LABEL[k]).join(' and ')} are set not to run while the app is hidden (Preferences, Background work).` }
  return { ok: true }
}

export interface Finished {
  id: string
  type: JobSummary['type']
  status: 'done' | 'failed' | 'cancelled'
}

/**
 * Compares the last known statuses with the new list. Jobs seen for the first time are only remembered (jobs loaded
 * from disk never trigger anything); a job that moves from unfinished to done/failed is reported once.
 */
export function finishedSince(prev: Map<string, JobSummary['status']> | null, list: Brief[]): { finished: Finished[]; next: Map<string, JobSummary['status']> } {
  const next = new Map<string, JobSummary['status']>(list.map((j) => [j.id, j.status]))
  const finished: Finished[] = []
  if (prev) {
    for (const j of list) {
      const was = prev.get(j.id)
      if (was && (was === 'running' || was === 'queued' || was === 'paused') && (j.status === 'done' || j.status === 'failed' || j.status === 'cancelled')) finished.push({ id: j.id, type: j.type, status: j.status })
    }
  }
  return { finished, next }
}

export interface BusyStretch {
  /** Action asked for by the last job that finished successfully with one. */
  then: FinishAction
  /** A job ended failed or cancelled during the stretch. */
  trouble: boolean
}

export const freshStretch = (): BusyStretch => ({ then: 'nothing', trouble: false })

/** Decides, once the list is idle, whether a quit/sleep may start. */
export function finishDecision(list: Brief[], stretch: BusyStretch, armed: FinishAction): { action: FinishAction; why?: string } {
  const want = armed !== 'nothing' ? armed : stretch.then
  if (want === 'nothing') return { action: 'nothing' }
  if (list.some((j) => isBusy(j) || j.status === 'paused')) return { action: 'nothing' }
  if (stretch.trouble) return { action: 'nothing', why: 'A job failed or was cancelled, so the computer was left as it is.' }
  return { action: want }
}

/** At the end of a countdown: only go ahead when nothing has started again and nothing is paused. */
export function countdownMayFinish(list: Brief[], decoy: boolean, resumed: boolean): boolean {
  return !resumed && !decoy && !list.some((j) => isBusy(j) || j.status === 'paused')
}

export function trayText(list: Brief[], locked: boolean, decoy: boolean): string {
  if (locked || decoy) return BRAND_NAME
  const n = activeCount(list)
  return n ? `${BRAND_NAME}: ${n} job${n === 1 ? '' : 's'} running` : BRAND_NAME
}

/** Notification texts are fixed strings (never a title or path) unless the details are public. */
export function doneText(status: 'done' | 'failed' | 'cancelled', type: JobSummary['type'], neutral: boolean): { title: string; body: string } {
  if (neutral) return { title: BRAND_NAME, body: status === 'done' ? 'A job finished.' : 'A job failed.' }
  const what = { render: 'Export', convert: 'Conversion', split: 'Split / Trim', extract: 'Download' }[kindOf(type)]
  return { title: BRAND_NAME, body: status === 'done' ? `${what} finished.` : `${what} failed. Open the Jobs tab for details.` }
}

/** What the window shows about hiding and the one-time finish action. */
export interface BackgroundState {
  armed: FinishAction
  countdown: { action: FinishAction; endsAt: number } | null
  hidden: boolean
}
