/**
 * UQ-8 notification centre — pure model (filters, unread, DND, job/update mapping).
 * No Electron/React. Toasts and the bell badge read these helpers.
 */

import { j2kResultLine } from './jpeg2000'
import { isProtectedPath } from './library'

export type NotificationTone = 'ok' | 'error' | 'warn' | 'info' | 'accent'

/** Filter tabs on the NotifyHelpV1 board. */
export type NotificationFilter = 'all' | 'exports' | 'agents' | 'updates'

export type NotificationKind = 'export' | 'agent' | 'update' | 'warning' | 'backup' | 'info'

export type NotificationActionId =
  | 'open-folder'
  | 'play'
  | 'retry'
  | 'open-jobs'
  /** Older stored cards only; both open Jobs. */
  | 'change-folder'
  | 'details'
  | 'restart-update'
  | 'tonight-update'
  | 'view'
  | 'open-centre'

export interface NotificationAction {
  id: NotificationActionId
  label: string
  /** Primary (filled) action on the board, e.g. Restart now. */
  primary?: boolean
}

export interface AppNotification {
  id: string
  kind: NotificationKind
  tone: NotificationTone
  title: string
  body: string
  createdAt: number
  read: boolean
  actions: readonly NotificationAction[]
  /** Job id when derived from the jobs list. */
  jobId?: string
  /** Update version string when derived from updates. */
  updateVersion?: string
}

export const DND_MS = 60 * 60 * 1000

export const NOTIFICATION_FILTERS: readonly { id: NotificationFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'exports', label: 'Exports' },
  { id: 'agents', label: 'Agents' },
  { id: 'updates', label: 'Updates' }
]

const FILTER_KINDS: Record<Exclude<NotificationFilter, 'all'>, readonly NotificationKind[]> = {
  exports: ['export'],
  agents: ['agent'],
  updates: ['update']
}

export function filterNotifications(
  items: readonly AppNotification[],
  filter: NotificationFilter
): AppNotification[] {
  if (filter === 'all') return [...items]
  const kinds = FILTER_KINDS[filter]
  return items.filter((n) => kinds.includes(n.kind))
}

/**
 * Notification panel top in CSS px: just below the top bar's bottom edge (+2 px studio accent
 * line), so the bell and Help stay visible; 48 px when no bar is measured.
 */
export function notificationPanelTop(barBottom: number | null): number {
  if (barBottom == null || !Number.isFinite(barBottom) || barBottom <= 0) return 48
  return Math.ceil(barBottom) + 2
}

/** "Mark all read" is enabled whenever something is unread; Do not disturb plays no part. */
export function canMarkAllRead(items: readonly AppNotification[]): boolean {
  return unreadCount(items) > 0
}

export function unreadCount(items: readonly AppNotification[]): number {
  return items.reduce((n, i) => n + (i.read ? 0 : 1), 0)
}

export function markAllRead(items: readonly AppNotification[]): AppNotification[] {
  return items.map((n) => (n.read ? n : { ...n, read: true }))
}

export function markRead(items: readonly AppNotification[], id: string): AppNotification[] {
  return items.map((n) => (n.id === id ? { ...n, read: true } : n))
}

/** True while a timed DND window is active, or while playback/recording asks for quiet. */
export function shouldSuppressToast(opts: {
  now: number
  dndUntil: number | null
  playing: boolean
  recording: boolean
}): boolean {
  if (opts.dndUntil !== null && opts.dndUntil > opts.now) return true
  if (opts.playing || opts.recording) return true
  return false
}

export function dndUntilFromNow(now: number, ms = DND_MS): number {
  return now + ms
}

export function dndActive(now: number, dndUntil: number | null): boolean {
  return dndUntil !== null && dndUntil > now
}

/** Relative age label for the board (2 min, 1 h, …). */
export function relativeAge(createdAt: number, now: number): string {
  const sec = Math.max(0, Math.floor((now - createdAt) / 1000))
  if (sec < 60) return 'just now'
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min} min`
  const hr = Math.floor(min / 60)
  if (hr < 48) return `${hr} h`
  const days = Math.floor(hr / 24)
  return `${days} d`
}

export interface JobNotifyInput {
  id: string
  type: string
  title: string
  status: 'done' | 'failed' | string
  finishedAt?: number
  error?: string
  destRoot?: string
  outputs?: readonly string[]
  warnings?: readonly string[]
}

/** One centre card for a finished or failed job (exports tab for render/convert/split/…). */
export function notificationFromJob(job: JobNotifyInput, now = Date.now()): AppNotification | null {
  if (job.status !== 'done' && job.status !== 'failed') return null
  const isExport =
    job.type === 'render' ||
    job.type === 'convert' ||
    job.type === 'split' ||
    job.type === 'extract' ||
    job.type === 'audio-render' ||
    job.type === 'library-combine'
  const kind: NotificationKind = isExport ? 'export' : 'info'
  const failed = job.status === 'failed'
  const actions: NotificationAction[] = []
  if (failed) {
    actions.push({ id: 'retry', label: 'Retry' })
    // Retrying with a different folder needs the export window; the card only links to Jobs, so say so.
    actions.push({ id: 'open-jobs', label: 'Open Jobs' })
  } else {
    if (job.destRoot) actions.push({ id: 'open-folder', label: 'Open folder' })
    // JPEG 2000 image sequences are folders (Done dialog: Open folder, no Play). Never call j2kResultLine on a protected path.
    const outs = job.outputs ?? []
    const sequenceOnly =
      outs.length > 0 &&
      outs.every((o) => {
        if (isProtectedPath(o)) return false
        return j2kResultLine(o)?.kind === 'sequence'
      })
    if (outs.length > 0 && !sequenceOnly) actions.push({ id: 'play', label: 'Play' })
  }
  return {
    id: `job:${job.id}:${job.status}`,
    kind,
    tone: failed ? 'error' : 'ok',
    title: failed ? 'Export failed' : 'Export finished',
    body: failed ? `${job.title}${job.error ? `: ${job.error}` : ''}` : job.title,
    createdAt: job.finishedAt ?? now,
    read: false,
    actions,
    jobId: job.id
  }
}

export interface UpdateNotifyInput {
  version: string
  state: 'downloaded' | 'available' | string
  at?: number
}

export function notificationFromUpdate(u: UpdateNotifyInput, now = Date.now()): AppNotification | null {
  if (u.state !== 'downloaded' && u.state !== 'available') return null
  const ready = u.state === 'downloaded'
  return {
    id: `update:${u.version}:${u.state}`,
    kind: 'update',
    tone: 'info',
    title: ready ? 'Update ready' : 'Update available',
    body: ready
      ? `Montage Mirage ${u.version} — restart to install`
      : `Montage Mirage ${u.version}`,
    createdAt: u.at ?? now,
    read: false,
    actions: ready
      ? [
          { id: 'restart-update', label: 'Restart now', primary: true },
          { id: 'tonight-update', label: 'Tonight' }
        ]
      : [{ id: 'view', label: 'View' }],
    updateVersion: u.version
  }
}

/** Merge newly derived cards into the list without duplicating ids; newer wins on same id. */
export function upsertNotifications(
  existing: readonly AppNotification[],
  incoming: readonly AppNotification[]
): AppNotification[] {
  if (!incoming.length) return [...existing]
  const map = new Map(existing.map((n) => [n.id, n]))
  for (const n of incoming) {
    const prev = map.get(n.id)
    if (prev) map.set(n.id, { ...n, read: prev.read, createdAt: prev.createdAt })
    else map.set(n.id, n)
  }
  return [...map.values()].sort((a, b) => b.createdAt - a.createdAt)
}

/** Sample cards matching NotifyHelpV1 (harness / empty-centre demos). */
export function demoNotifications(now = Date.now()): AppNotification[] {
  return [
    {
      id: 'demo:export-ok',
      kind: 'export',
      tone: 'ok',
      title: 'Export finished',
      body: 'Coast — YouTube 4K · 1.2 GB',
      createdAt: now - 2 * 60 * 1000,
      read: false,
      actions: [
        { id: 'open-folder', label: 'Open folder' },
        { id: 'play', label: 'Play' }
      ]
    },
    {
      id: 'demo:export-fail',
      kind: 'export',
      tone: 'error',
      title: 'Export failed',
      body: 'Night City — Edit master: disk full',
      createdAt: now - 8 * 60 * 1000,
      read: false,
      actions: [
        { id: 'retry', label: 'Retry' },
        { id: 'open-jobs', label: 'Open Jobs' }
      ]
    },
    {
      id: 'demo:plugin',
      kind: 'warning',
      tone: 'warn',
      title: 'Plug-in isolated',
      body: 'Glitch Box crashed during scan',
      createdAt: now - 60 * 60 * 1000,
      read: true,
      actions: [{ id: 'open-jobs', label: 'Open Jobs' }]
    },
    {
      id: 'demo:update',
      kind: 'update',
      tone: 'info',
      title: 'Update ready',
      body: 'Montage Mirage 1.6.8 — restart to install',
      createdAt: now - 60 * 60 * 1000,
      read: true,
      actions: [
        { id: 'restart-update', label: 'Restart now', primary: true },
        { id: 'tonight-update', label: 'Tonight' }
      ]
    },
    {
      id: 'demo:backup',
      kind: 'backup',
      tone: 'accent',
      title: 'Backup complete',
      body: 'Sunset Session · 3 versions kept',
      createdAt: now - 3 * 60 * 60 * 1000,
      read: true,
      actions: [{ id: 'view', label: 'View' }]
    }
  ]
}

/** A toast/notice line also lands in the centre so the toast can open it. */
export function notificationFromToast(text: string, now = Date.now()): AppNotification {
  return {
    id: `toast:${now}:${text.slice(0, 48)}`,
    kind: 'info',
    tone: 'info',
    title: 'Notice',
    body: text,
    createdAt: now,
    read: false,
    actions: [{ id: 'open-centre', label: 'Open' }]
  }
}
