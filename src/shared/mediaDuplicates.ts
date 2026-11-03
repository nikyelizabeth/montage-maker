/**
 * Exact duplicate entries in a project's media list (pure; no file access).
 * Entries are linked when they share a normalised path, a Library asset id, or a size plus content hash.
 * "Similar" items (same name, near size, same picture) are never merged here.
 * Protected (encrypted Library) entries only ever link to other protected entries by content, using the
 * Library's own hash; plain and protected entries are never compared by content or path.
 */

export interface DupItem {
  id: string
  path: string
  /** Real size on disk when known (otherwise the size recorded in the project). */
  size?: number
  assetId?: string
  /** An encrypted Library item (its path is a protected address, not a file). */
  protected?: boolean
  missing?: boolean
}

export type DupReason = 'path' | 'asset' | 'content'

export interface MediaDupGroup {
  /** Project media ids, in project order. */
  ids: string[]
  /** Why they are one group; the strongest link wins (same path, then same Library item, then same content). */
  reason: DupReason
}

/** Case-insensitive, slash-agnostic, no trailing slash: how Windows compares file paths. */
export function normalisePath(p: string): string {
  return p.replace(/\//g, '\\').replace(/\\+$/, '').toLowerCase()
}

/** Ids of plain/protected entries that share a size with another entry of the same kind, so they could be identical. */
export function sizeCandidates(items: DupItem[]): DupItem[] {
  const count = new Map<string, number>()
  const key = (i: DupItem): string => `${i.protected ? 'p' : 'f'}|${i.size}`
  const usable = items.filter((i) => !i.missing && (i.size ?? 0) > 0)
  for (const i of usable) count.set(key(i), (count.get(key(i)) ?? 0) + 1)
  return usable.filter((i) => (count.get(key(i)) ?? 0) > 1)
}

const RANK: Record<DupReason, number> = { path: 0, asset: 1, content: 2 }

/**
 * Groups entries linked by path, asset id or content. `hashOf` returns the hash known for an entry, if any
 * (entries without one are never linked by content).
 */
export function mediaDuplicateGroups(items: DupItem[], hashOf: (item: DupItem) => string | undefined): MediaDupGroup[] {
  const live = items.filter((i) => !i.missing)
  const parent = new Map<string, string>(live.map((i) => [i.id, i.id]))
  const find = (x: string): string => {
    let r = x
    while (parent.get(r) !== r) r = parent.get(r)!
    while (parent.get(x) !== r) {
      const n = parent.get(x)!
      parent.set(x, r)
      x = n
    }
    return r
  }
  const reasons = new Map<string, DupReason>()
  const link = (a: string, b: string, why: DupReason): void => {
    const ra = find(a)
    const rb = find(b)
    const best = [reasons.get(ra), reasons.get(rb), why].filter((x): x is DupReason => !!x).reduce((m, x) => (RANK[x] < RANK[m] ? x : m))
    if (ra !== rb) parent.set(rb, ra)
    reasons.set(find(a), best)
  }
  const bucket = (keyOf: (i: DupItem) => string | null, why: DupReason): void => {
    const first = new Map<string, string>()
    for (const i of live) {
      const k = keyOf(i)
      if (!k) continue
      const f = first.get(k)
      if (f === undefined) first.set(k, i.id)
      else link(f, i.id, why)
    }
  }
  bucket((i) => (i.protected || !i.path ? null : normalisePath(i.path)), 'path')
  bucket((i) => (i.assetId ? i.assetId : null), 'asset')
  bucket((i) => {
    const h = hashOf(i)
    return h && (i.size ?? 0) > 0 ? `${i.protected ? 'p' : 'f'}|${i.size}|${h}` : null
  }, 'content')

  const byRoot = new Map<string, string[]>()
  for (const i of live) byRoot.set(find(i.id), [...(byRoot.get(find(i.id)) ?? []), i.id])
  const out: MediaDupGroup[] = []
  for (const [root, ids] of byRoot) if (ids.length > 1) out.push({ ids, reason: reasons.get(root) ?? 'content' })
  return out
}
