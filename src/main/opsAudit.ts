import { appendFile, mkdir, rename, stat } from 'node:fs/promises'
import path from 'node:path'
import { sanitizeAudit, type AuditEntry } from '../shared/oplayer/audit'

/**
 * Audit trail of operation-layer activity (what ran, from where, how big, with what result). A session ring in
 * memory plus a JSON-lines file in the data folder (rotated at 1 MB). Entries hold no content (see `AuditEntry`).
 */
const RING = 500
const MAX_BYTES = 1_000_000
const ring: AuditEntry[] = []
let file: string | null = null
let writing: Promise<void> = Promise.resolve()
let budget = 200
let windowStart = 0

export function configureAudit(dataDir: string): void {
  file = path.join(dataDir, 'ops-audit.jsonl')
}

/** Records one entry from the editor (validated; dropped if malformed or too frequent). */
export function recordAudit(raw: unknown): void {
  const now = Date.now()
  if (now - windowStart > 60_000) {
    windowStart = now
    budget = 200
  }
  if (budget <= 0) return
  const e = sanitizeAudit(raw, now)
  if (!e) return
  budget--
  ring.push(e)
  if (ring.length > RING) ring.shift()
  const f = file
  if (!f) return
  writing = writing
    .then(async () => {
      await mkdir(path.dirname(f), { recursive: true })
      const s = await stat(f).catch(() => null)
      if (s && s.size > MAX_BYTES) await rename(f, `${f}.1`).catch(() => {})
      await appendFile(f, `${JSON.stringify(e)}\n`)
    })
    .catch(() => {})
}

export const auditList = (): AuditEntry[] => ring.slice()

/** Forget the session ring (a lock or wipe); the file stays unless wiped with the data folder. */
export function forgetAudit(): void {
  ring.length = 0
}
