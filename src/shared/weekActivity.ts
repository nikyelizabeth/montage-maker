/**
 * Home weekly activity summary (UX-home-today-round4).
 * Pure: counts only from real inputs. Never invents edit time or export counts.
 */
export const WEEK_MS = 7 * 24 * 60 * 60 * 1000

export interface WeekJobInput {
  status: string
  finishedAt?: number
  /** Job type when known; export-like types count toward exportsDone. */
  type?: string
}

export interface WeekActivityInput {
  now: number
  /** Epoch ms when each recent project was last opened/saved (recentMeta.at). */
  recentAts?: readonly number[]
  /** Finished jobs (real job store rows only). */
  jobs?: readonly WeekJobInput[]
  /** Accumulated edit milliseconds recorded this week (heartbeat store); 0 / absent = unknown. */
  editMs?: number
}

export interface WeekActivitySummary {
  /** Projects with a real recentMeta.at inside the rolling week. */
  projectsTouched: number
  /** Finished export-like jobs with finishedAt inside the week. */
  exportsDone: number
  /** Recorded edit ms this week; 0 when none was recorded (do not invent a timer). */
  editMs: number
  /** True only when editMs comes from a positive recorded accumulator. */
  hasEditTime: boolean
}

const EXPORT_TYPES = new Set(['render', 'audio-render', 'export', 'library-combine', 'extract'])

/** Start of the rolling 7-day window ending at `now`. */
export function weekWindowStart(now: number): number {
  return Math.max(0, now - WEEK_MS)
}

function inWeek(at: number | undefined, start: number, now: number): boolean {
  return typeof at === 'number' && Number.isFinite(at) && at >= start && at <= now
}

function isExportJob(j: WeekJobInput): boolean {
  if (j.status !== 'done' && j.status !== 'completed') return false
  if (!j.type) return true
  return EXPORT_TYPES.has(j.type) || j.type.includes('render') || j.type.includes('export')
}

/**
 * Summarise this week's real activity. Omits inventing hours when `editMs` is absent/0.
 * Job statuses other than done/completed never count; unfinished jobs are ignored.
 */
export function summarizeWeek(input: WeekActivityInput): WeekActivitySummary {
  const now = Number.isFinite(input.now) ? input.now : 0
  const start = weekWindowStart(now)
  let projectsTouched = 0
  for (const at of input.recentAts ?? []) if (inWeek(at, start, now)) projectsTouched++

  let exportsDone = 0
  for (const j of input.jobs ?? []) {
    if (!isExportJob(j)) continue
    if (inWeek(j.finishedAt, start, now)) exportsDone++
  }

  const raw = typeof input.editMs === 'number' && Number.isFinite(input.editMs) ? Math.max(0, Math.floor(input.editMs)) : 0
  return {
    projectsTouched,
    exportsDone,
    editMs: raw,
    hasEditTime: raw > 0
  }
}

/** HH:MM:SS from milliseconds; null when there is no recorded edit time. */
export function formatEditDuration(editMs: number, hasEditTime: boolean): string | null {
  if (!hasEditTime || !(editMs > 0)) return null
  const total = Math.floor(editMs / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/**
 * Short chip line for Home. Never invents hours — when edit time is unknown,
 * only projects/exports that exist are listed (empty string when nothing real).
 */
export function weekSummaryLine(s: WeekActivitySummary): string {
  const parts: string[] = []
  const dur = formatEditDuration(s.editMs, s.hasEditTime)
  if (dur) parts.push(dur)
  if (s.projectsTouched > 0) parts.push(s.projectsTouched === 1 ? '1 project' : `${s.projectsTouched} projects`)
  if (s.exportsDone > 0) parts.push(s.exportsDone === 1 ? '1 export' : `${s.exportsDone} exports`)
  return parts.join(' · ')
}
