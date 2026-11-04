import { randomBytes } from 'node:crypto'
import { isDestructiveOp } from '../shared/assistant/suggest'

/**
 * Main-side approval of operation batches from the assistant and the index (AI plan O1, IDX 11.1.5).
 * A token is minted by main only for those sources, binds the plan hash (operation ids, canonical parameters and the
 * project revision), the resolved Library id set and the Library generation, works once, and expires. All tokens die
 * when the session is locked, a decoy opens or the profile changes (`clear`); a quit drops them with the process.
 */
export type ApprovalSource = 'assistant' | 'index'
export const APPROVAL_SOURCES: readonly string[] = ['assistant', 'index']

export interface ApprovalBinding {
  source: string
  hash: string
  /** Library ids the batch resolves to (any order). */
  ids: string[]
  /** The editor's Library generation; any lock or reread of the Library changes it. */
  generation: number
  /** Whether any resolved item is protected. */
  usesProtected: boolean
  /** Registry names of the batch's operations. Main decides itself whether any is destructive (an unknown name counts as destructive). */
  ops: string[]
}

interface Entry {
  key: string
  usesProtected: boolean
  epoch: number
  expires: number
}

export interface Approvals {
  /**
   * A batch with a destructive operation is refused unless `confirmed` (the person's explicit click on that exact batch,
   * not an automatic apply). The confirmation is part of the binding, so redeem cannot be satisfied by a token minted without it.
   */
  mint(b: ApprovalBinding, confirmed?: boolean): string | null
  /** True once per token, only for the exact binding it was minted for, before expiry, in the same session. */
  redeem(token: unknown, b: ApprovalBinding): boolean
  clear(): void
}

const MAX_OUTSTANDING = 32
export const APPROVAL_TTL_MS = 5 * 60_000

/** Whether any operation of the batch is destructive; unknown names count as destructive. */
export const bindingDestructive = (b: ApprovalBinding): boolean => b.ops.some(isDestructiveOp)

const keyOf = (b: ApprovalBinding): string => `${b.source}|${b.hash}|${b.generation}|${b.usesProtected ? 'p' : 'n'}|${bindingDestructive(b) ? 'd' : 's'}|${[...new Set(b.ids)].sort().join(',')}`

export function createApprovals(opts: { now?: () => number; ttlMs?: number; policyAllowsProtected?: () => boolean; onRedeem?: (source: ApprovalSource) => void } = {}): Approvals {
  const now = opts.now ?? Date.now
  const ttl = opts.ttlMs ?? APPROVAL_TTL_MS
  const allows = opts.policyAllowsProtected ?? ((): boolean => false)
  const tokens = new Map<string, Entry>()
  let epoch = 0
  const valid = (b: ApprovalBinding): boolean =>
    !!b && APPROVAL_SOURCES.includes(b.source) && typeof b.hash === 'string' && b.hash.length > 0 && b.hash.length <= 64 && Number.isSafeInteger(b.generation) && Array.isArray(b.ids) && b.ids.length <= 5000 && b.ids.every((i) => typeof i === 'string' && i.length <= 120) && Array.isArray(b.ops) && b.ops.length >= 1 && b.ops.length <= 50 && b.ops.every((o) => typeof o === 'string' && o.length <= 60)
  return {
    mint(b, confirmed) {
      if (!valid(b)) return null
      if (b.usesProtected && !allows()) return null
      if (bindingDestructive(b) && confirmed !== true) return null
      const t = now()
      for (const [k, e] of tokens) if (e.expires <= t) tokens.delete(k)
      if (tokens.size >= MAX_OUTSTANDING) tokens.delete(tokens.keys().next().value as string)
      const token = randomBytes(18).toString('hex')
      tokens.set(token, { key: keyOf(b), usesProtected: !!b.usesProtected, epoch, expires: t + ttl })
      return token
    },
    redeem(token, b) {
      if (typeof token !== 'string') return false
      const e = tokens.get(token)
      // Any attempt spends the token: a wrong guess cannot be retried with changed parameters.
      tokens.delete(token)
      if (!e || !valid(b)) return false
      if (e.epoch !== epoch || e.expires <= now()) return false
      if (e.key !== keyOf(b)) return false
      if (b.usesProtected && !allows()) return false
      opts.onRedeem?.(b.source as ApprovalSource)
      return true
    },
    clear() {
      epoch++
      tokens.clear()
    }
  }
}
