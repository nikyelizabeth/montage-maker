import { MAX_ALTERNATES, addAlternate, pickFinal, removeAlternate, selectAlternate, type ClipAlternate, type WithAlternates } from './alternates'

/**
 * CA-take-stacks (SP-1 / PW-9): video take stacks on top of the clip-alternates ring (`alternates.ts`).
 * Pure logic only: no media is ever deleted here (library items stay), every op mutates one clip (the caller wraps it in
 * one undo step) and project format is unchanged (stacks ARE `alts`, which already stamps `requires: alternates`).
 * Recognition is a cheap, local, explainable heuristic (file-name stem + length); it only SUGGESTS groups, the user confirms.
 */

/** The fields of a library item that recognition reads. */
export interface TakeCandidate {
  id: string
  name: string
  title?: string
  kind: string
  naturalDuration: number | null
  missing?: boolean
}

export interface TakeGroup {
  /** Shared normalised name, e.g. "interview". */
  stem: string
  /** Library item ids, ordered by take number when present, else by name. */
  ids: string[]
  reason: string
}

/** Longest allowed length difference between two takes of one moment (fraction of the longer one). */
export const TAKE_DURATION_TOLERANCE = 0.35
/** Recognition looks at no more than this many items (budget for big libraries). */
export const TAKE_RECOGNITION_LIMIT = 5000

const EXT = /\.[a-z0-9]{2,5}$/i
// "take 2", "take_02", "t3", "(2)", "- copy", "_v2", trailing counters
const SUFFIX = /(?:[\s._-]*(?:take|tk|t|v|copy|alt)[\s._-]*\d+|[\s._-]*\(\d+\)|[\s._-]*copy|[\s._-]+\d{1,3})$/i

/** "Interview_take03.mp4" → { stem: "interview", n: 3 }. */
export function takeStem(name: string): { stem: string; n: number } {
  let base = name.replace(EXT, '').trim()
  let n = 0
  for (let i = 0; i < 3; i++) {
    const m = SUFFIX.exec(base)
    if (!m || m.index === 0) break
    const num = /\d+/.exec(m[0])
    if (num && !n) n = Number(num[0])
    base = base.slice(0, m.index)
  }
  return { stem: base.toLowerCase().replace(/[\s._-]+/g, ' ').trim(), n }
}

const near = (a: number | null, b: number | null): boolean => {
  if (a === null || b === null) return a === b
  const hi = Math.max(a, b)
  return hi === 0 || Math.abs(a - b) / hi <= TAKE_DURATION_TOLERANCE
}

/**
 * Suggests groups of library items that look like takes of one moment: same kind (video/audio), same name stem, similar
 * length, at least two items. `isProtected` items are never grouped (protected media derives nothing here). Order-stable.
 */
export function recognizeTakeGroups(items: readonly TakeCandidate[], isProtected: (id: string) => boolean = () => false): TakeGroup[] {
  const buckets = new Map<string, Array<{ c: TakeCandidate; n: number }>>()
  for (const c of items.slice(0, TAKE_RECOGNITION_LIMIT)) {
    if (c.missing || isProtected(c.id) || (c.kind !== 'video' && c.kind !== 'audio')) continue
    const { stem, n } = takeStem(c.name)
    if (stem.length < 2) continue
    const key = `${c.kind}|${stem}`
    const list = buckets.get(key)
    if (list) list.push({ c, n })
    else buckets.set(key, [{ c, n }])
  }
  const groups: TakeGroup[] = []
  for (const [key, list] of buckets) {
    // split a bucket into runs whose lengths are all near the first member's
    const rest = [...list]
    while (rest.length) {
      const head = rest.shift() as { c: TakeCandidate; n: number }
      const run = [head]
      for (let i = rest.length - 1; i >= 0; i--) {
        if (near(head.c.naturalDuration, rest[i].c.naturalDuration)) run.unshift(...rest.splice(i, 1))
      }
      if (run.length < 2) continue
      run.sort((a, b) => a.n - b.n || a.c.name.localeCompare(b.c.name))
      groups.push({ stem: key.split('|')[1], ids: run.map((r) => r.c.id), reason: 'Same name and similar length' })
    }
  }
  return groups
}

/** What a clip's stack looks like: the shown choice first, then the stacked ones in cycle order. */
export interface StackView {
  size: number
  active: { sourceId: string | null; in?: number; title?: string }
  others: ClipAlternate[]
}

export function stackView(c: WithAlternates): StackView | null {
  if (!c.alts?.length) return null
  return { size: c.alts.length + 1, active: { sourceId: c.sourceId, ...(c.in ? { in: c.in } : {}), ...(c.title ? { title: c.title } : {}) }, others: c.alts.map((a) => ({ ...a })) }
}

/**
 * Stacks every id of a recognised group (except the clip's own media and ones already stacked) behind the clip as
 * `take` alternates. Returns how many were added; stops at MAX_ALTERNATES.
 */
export function stackGroup(c: WithAlternates, group: Pick<TakeGroup, 'ids'>): number {
  const have = new Set<string | null>([c.sourceId, ...(c.alts ?? []).map((a) => a.sourceId)])
  let n = 0
  for (const id of group.ids) {
    if (have.has(id)) continue
    if (!addAlternate(c, { sourceId: id, kind: 'take' })) break
    have.add(id)
    n++
  }
  return n
}

/** Swap: makes the stacked alternate `id` the shown choice (nothing lost; undo restores). */
export const swapTake = (c: WithAlternates, id: string): boolean => selectAlternate(c, id)

/**
 * Confirm: keeps the shown choice and closes the stack. The dropped choices stay in the library (only the stack entry goes);
 * returns the source ids that were dropped from the stack so the UI can say what happened.
 */
export function confirmStack(c: WithAlternates): string[] {
  const dropped = (c.alts ?? []).map((a) => a.sourceId).filter((s): s is string => s !== null)
  pickFinal(c)
  return dropped
}

/**
 * Split: takes alternate `id` out of the stack and returns what a clip for it needs (media + in point + title); the caller
 * places that new clip (same timing, another lane) in the same undo step. Null when the alternate does not exist.
 */
export function splitTake(c: WithAlternates, id: string): { sourceId: string | null; in?: number; title?: string } | null {
  const a = c.alts?.find((x) => x.id === id)
  if (!a) return null
  const out = { sourceId: a.sourceId, ...(a.in ? { in: a.in } : {}), ...(a.title ? { title: a.title } : {}) }
  removeAlternate(c, id)
  return out
}

/** Why a protected or oversized stack request is refused (null: fine). */
export function stackRefusal(c: WithAlternates, ids: readonly string[], isProtected: (id: string) => boolean): string | null {
  if (ids.some(isProtected)) return 'Protected media cannot be grouped into take stacks.'
  if ((c.alts?.length ?? 0) + ids.length > MAX_ALTERNATES) return `A stack holds at most ${MAX_ALTERNATES} alternates.`
  return null
}
