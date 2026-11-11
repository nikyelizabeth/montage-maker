/**
 * Pure facts for the shared status strip (SU-2): save/autosave text, CPU load from two samples, free-disk text and the
 * shortcut hints. No Electron or React here so it can be tested and reused by every studio.
 */

export type StripSave = 'saved' | 'unsaved' | 'saving'

/** One reading of `os.cpus()` summed over all cores (idle and total ticks). */
export interface CpuSample {
  idle: number
  total: number
}

/** What the main process answers to `system:stats`. */
export interface SystemStats {
  cpu: CpuSample
  /** Free bytes on the drive that holds the app data, or null when unknown. */
  diskFreeBytes: number | null
}

/** CPU load 0..100 between two samples; null when there is no usable interval yet. */
export function cpuPercent(prev: CpuSample | null, next: CpuSample): number | null {
  if (!prev) return null
  const total = next.total - prev.total
  const idle = next.idle - prev.idle
  if (!(total > 0) || idle < 0) return null
  return Math.max(0, Math.min(100, Math.round((1 - idle / total) * 100)))
}

export function cpuText(percent: number | null): string {
  return percent === null ? 'CPU …' : `CPU ${percent}%`
}

export function diskText(free: number | null): string {
  if (free === null || !Number.isFinite(free) || free < 0) return 'Disk …'
  const gb = free / 1024 ** 3
  if (gb >= 100) return `Disk ${Math.round(gb)} GB free`
  if (gb >= 1) return `Disk ${gb.toFixed(1)} GB free`
  return `Disk ${Math.round(free / 1024 ** 2)} MB free`
}

/** Disk space low enough to warn about (under 2 GB). */
export function diskLow(free: number | null): boolean {
  return free !== null && free >= 0 && free < 2 * 1024 ** 3
}

export function saveText(status: StripSave, autosave: boolean): string {
  if (status === 'saving') return 'Saving…'
  if (status === 'unsaved') return autosave ? 'Unsaved changes (autosave on)' : 'Unsaved changes'
  return autosave ? 'Saved (autosave on)' : 'Saved'
}

export const STRIP_HINTS: readonly { keys: string; label: string }[] = [
  { keys: 'Ctrl+K', label: 'Search everything' },
  { keys: '?', label: 'Shortcuts' }
]

/** Status-strip line for the notification centre (NotifyHelpV1). */
export const NOTIFICATION_STRIP_HINT =
  'Notification centre (bell) and Help (?) open as side panels over any studio · Esc closes'
