import { opByName } from './defs'
import type { OpSource, Risk } from './types'

/**
 * One line of the operations audit trail. Fixed vocabulary only: operation names, counts and codes. Never a
 * batch label, title, file name, path, text or item id (those can name protected content).
 */
export type AuditOutcome = 'previewed' | 'applied' | 'refused' | 'undone'
export type AuditCode = 'ok' | 'invalid' | 'unavailable' | 'protected' | 'locked' | 'stale' | 'not-approved' | 'failed'

export interface AuditEntry {
  t: number
  source: OpSource
  outcome: AuditOutcome
  target: 'project' | 'library'
  ops: string[]
  risk: Risk
  added: number
  removed: number
  changed: number
  code: AuditCode
}

const OUTCOMES = new Set(['previewed', 'applied', 'refused', 'undone'])
const SOURCES = new Set(['user', 'view', 'assistant', 'index'])
const CODES = new Set(['ok', 'invalid', 'unavailable', 'protected', 'locked', 'stale', 'not-approved', 'failed'])
const count = (v: unknown): number => (typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= 1_000_000 ? v : 0)

/** The entry if `raw` (from the renderer) fits the vocabulary; anything else is dropped. Names must be real operations. */
export function sanitizeAudit(raw: unknown, now = Date.now()): AuditEntry | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (!SOURCES.has(r.source as string) || !OUTCOMES.has(r.outcome as string) || !CODES.has(r.code as string)) return null
  if (r.target !== 'project' && r.target !== 'library') return null
  if (r.risk !== 'safe' && r.risk !== 'review') return null
  if (!Array.isArray(r.ops) || r.ops.length > 50) return null
  const ops = (r.ops as unknown[]).filter((o): o is string => typeof o === 'string' && !!opByName(o))
  return {
    t: now,
    source: r.source as OpSource,
    outcome: r.outcome as AuditOutcome,
    target: r.target,
    ops,
    risk: r.risk,
    added: count(r.added),
    removed: count(r.removed),
    changed: count(r.changed),
    code: r.code as AuditCode
  }
}
