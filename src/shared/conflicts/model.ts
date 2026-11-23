/**
 * Shared conflict model (VAR-core; BRANCH-core consumes the same types). Pure: no Electron, React, fs or
 * clock. A conflict is a pure record that is stored inside the sealed project; resolving one is an explicit
 * operation done by the caller, never an automatic overwrite.
 */

export type ConflictKind = 'both-changed' | 'removed-in-master' | 'removed-in-overlay'

/** What the user chose. `keep-overlay` keeps the variation's own version; `take-master` drops the override. */
export type ConflictChoice = 'keep-overlay' | 'take-master'

export interface ConflictRecord {
  /** Deterministic: `<itemId>|<kind>|<masterHash>`, so detecting twice never duplicates. */
  id: string
  itemId: string
  kind: ConflictKind
  /** Hashes of the item when the override was made / now in the master / in the overlay (null: absent). */
  baseHash: string
  masterHash: string | null
  overlayHash: string | null
  [extra: string]: unknown
}

/** `baseHash` of an item that did not exist in the master when the overlay last accepted it. */
export const ABSENT_HASH = 'none'

/** Upper bound of stored conflicts per overlay (bounded sealed state; further ones are dropped, never the overrides). */
export const MAX_CONFLICTS = 2000

/** JSON with object keys sorted, so equal values always give identical text (deterministic resolve + hashes). */
export function stableStringify(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null'
  if (Array.isArray(v)) return `[${v.map((x) => (x === undefined ? 'null' : stableStringify(x))).join(',')}]`
  const o = v as Record<string, unknown>
  const keys = Object.keys(o)
    .filter((k) => o[k] !== undefined)
    .sort()
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(o[k])}`).join(',')}}`
}

/**
 * A 64-bit (two FNV-1a lanes) content fingerprint. Not a security primitive: it only tells "same / changed"
 * inside one sealed project and is never exposed outside it (no cross-profile equality oracle).
 */
export function hashValue(v: unknown): string {
  const s = stableStringify(v)
  let a = 0x811c9dc5
  let b = 0x01000193 ^ s.length
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    a = Math.imul(a ^ c, 0x01000193) >>> 0
    b = Math.imul(b ^ ((c << 7) | (c >>> 1)), 0x85ebca6b) >>> 0
  }
  return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0')
}

/**
 * Three-way classification of one item: `base` when the overlay forked it, `master` now, `overlay` now.
 * null = no conflict (the master did not change, or both ended up equal).
 */
export function classifyThreeWay(base: string | null, master: string | null, overlay: string | null): ConflictKind | null {
  if (master === base) return null
  if (master === overlay) return null
  if (master === null) return 'removed-in-master'
  if (overlay === null) return 'removed-in-overlay'
  return 'both-changed'
}

export const conflictId = (itemId: string, kind: ConflictKind, masterHash: string | null): string => `${itemId}|${kind}|${masterHash ?? 'none'}`

export function makeConflict(itemId: string, kind: ConflictKind, baseHash: string, masterHash: string | null, overlayHash: string | null): ConflictRecord {
  return { id: conflictId(itemId, kind, masterHash), itemId, kind, baseHash, masterHash, overlayHash }
}

/** Sorted by item id then id, capped; the stored list is always this canonical form. */
export function canonicalConflicts(list: ConflictRecord[]): ConflictRecord[] {
  const seen = new Set<string>()
  const out: ConflictRecord[] = []
  for (const c of list) {
    if (seen.has(c.id)) continue
    seen.add(c.id)
    out.push(c)
  }
  out.sort((x, y) => (x.itemId < y.itemId ? -1 : x.itemId > y.itemId ? 1 : x.id < y.id ? -1 : x.id > y.id ? 1 : 0))
  return out.slice(0, MAX_CONFLICTS)
}

const KINDS: readonly string[] = ['both-changed', 'removed-in-master', 'removed-in-overlay']

/** Reads stored conflicts defensively; unknown fields on a record are kept, malformed records dropped. */
export function cleanConflicts(raw: unknown): ConflictRecord[] {
  if (!Array.isArray(raw)) return []
  const out: ConflictRecord[] = []
  for (const r of raw) {
    const c = r as Partial<ConflictRecord> | null
    if (!c || typeof c !== 'object') continue
    if (typeof c.id !== 'string' || typeof c.itemId !== 'string' || typeof c.baseHash !== 'string') continue
    if (typeof c.kind !== 'string' || !KINDS.includes(c.kind)) continue
    const masterHash = typeof c.masterHash === 'string' ? c.masterHash : null
    const overlayHash = typeof c.overlayHash === 'string' ? c.overlayHash : null
    out.push({ ...(c as ConflictRecord), masterHash, overlayHash })
  }
  return canonicalConflicts(out)
}
