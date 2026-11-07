/**
 * Rolling project-backup retention (PQ-2). Pure: the main process lists the backup files and deletes
 * what this returns. Keeps the newest `keepLast`, plus the newest backup of each of the last
 * `dailyDays` calendar days, then drops the oldest until the total fits `maxBytes`. The newest
 * backup is never dropped, even when it alone exceeds the cap.
 */
export interface BackupEntry {
  name: string
  /** epoch ms the backup was taken */
  time: number
  bytes: number
}

export interface BackupPolicy {
  keepLast: number
  dailyDays: number
  maxBytes: number
}

export const DEFAULT_BACKUP_POLICY: BackupPolicy = { keepLast: 10, dailyDays: 7, maxBytes: 512 * 1024 * 1024 }

/** Policy for the user's "backups to keep" setting (1-50); anything else falls back to the default 10. */
export function backupPolicyFor(keep: unknown): BackupPolicy {
  const n = typeof keep === 'number' && Number.isFinite(keep) ? Math.min(50, Math.max(1, Math.floor(keep))) : DEFAULT_BACKUP_POLICY.keepLast
  return { ...DEFAULT_BACKUP_POLICY, keepLast: n }
}

const DAY_MS = 86_400_000

/** Calendar day key in local time, so "one per day" matches what the user sees. */
const dayKey = (t: number): string => {
  const d = new Date(t)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

export function planBackupRetention(entries: readonly BackupEntry[], now: number, policy: BackupPolicy = DEFAULT_BACKUP_POLICY): { keep: BackupEntry[]; remove: BackupEntry[] } {
  const sorted = [...entries].sort((a, b) => b.time - a.time || (a.name < b.name ? 1 : -1))
  const keepLast = Math.max(1, Math.floor(policy.keepLast))
  const kept = new Set<BackupEntry>(sorted.slice(0, keepLast))
  const seenDays = new Set<string>()
  const cutoff = now - Math.max(0, policy.dailyDays) * DAY_MS
  for (const e of sorted) {
    if (e.time < cutoff) break
    const k = dayKey(e.time)
    if (!seenDays.has(k)) {
      seenDays.add(k)
      kept.add(e)
    }
  }
  let keep = sorted.filter((e) => kept.has(e))
  let total = keep.reduce((s, e) => s + e.bytes, 0)
  while (keep.length > 1 && total > policy.maxBytes) {
    const oldest = keep[keep.length - 1]
    total -= oldest.bytes
    keep = keep.slice(0, -1)
  }
  const keepSet = new Set(keep)
  return { keep, remove: sorted.filter((e) => !keepSet.has(e)) }
}
