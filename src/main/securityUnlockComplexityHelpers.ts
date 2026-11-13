/**
 * Pure helpers extracted from main/security.ts unlock path (ARCH-complexity-main-security-ts).
 * No vault state, Electron, or key material — covering tests load this module alone.
 */
import { normalizeAnswers } from './crypto'
import type { UnlockMethod, UnlockResult } from '../shared/types'

/** Master or recovery unlock branch (questions are not backup for this gate). */
export function isBackupUnlockMethod(method: UnlockMethod): method is 'master' | 'recovery' {
  return method === 'master' || method === 'recovery'
}

/** Primary/questions text0: answers normalised; otherwise String(secret). Not used for recovery key text. */
export function normalizeUnlockText0(method: UnlockMethod, secret: string | string[]): string {
  return method === 'questions'
    ? normalizeAnswers(Array.isArray(secret) ? secret : [String(secret)])
    : String(secret)
}

/** Retry-in seconds from a captured clock `t` (never call now() inside). */
export function retryInSeconds(blockedUntil: number, t: number): number {
  return Math.ceil((blockedUntil - t) / 1000)
}

/** Identical lockedOut UnlockResult for both prior lockedOut arms. */
export function lockedOutUnlockResult(): UnlockResult {
  return { ok: false, lockedOut: true, attemptsLeft: 0 }
}

/**
 * After decoy-path primaryFailure(..., true): return the same failure object, or start decoy.
 * `retryIn === 0` still suppresses decoy (retryIn !== undefined).
 */
export function primaryDecoyAfterFailureKind(r: UnlockResult): 'failure' | 'decoy' {
  if (r.ok) return 'decoy'
  if (r.lockedOut || r.retryIn !== undefined || r.error) return 'failure'
  return 'decoy'
}
