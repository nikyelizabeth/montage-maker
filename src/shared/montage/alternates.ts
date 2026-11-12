import type { ClipInstance } from './model'

/**
 * UX-clip-alternates (SE-3): other shots, vocal takes or music cues stacked on one clip.
 * The clip itself always holds the ACTIVE choice (its `sourceId`, `in`, `title`), so preview, export and every older
 * code path keep working unchanged; `alts` holds the others, in cycle order. Cycling swaps the active choice with the
 * next one (the ring rotates), so nothing is ever lost until `pickFinal`. The clip's timing, effects and place never change.
 * Older builds ignore `alts`; files that use it list 'alternates' in `requires` so an older build won't save over them.
 */

export type AlternateKind = 'shot' | 'take' | 'cue'

export interface ClipAlternate {
  id: string
  sourceId: string | null
  /** Seconds into the source (as `ClipInstance.in`). */
  in?: number
  title?: string
  kind?: AlternateKind
}

export const MAX_ALTERNATES = 12

/** Clip with alternates (kept loose so music pieces and other clip kinds can reuse the same ops). */
export type WithAlternates = Pick<ClipInstance, 'sourceId' | 'in' | 'title'> & { alts?: ClipAlternate[] }

/** Number shown on the stacked-edge badge: the active choice plus the stacked ones (0 = no badge). */
export const alternateCount = (c: Pick<WithAlternates, 'alts'>): number => (c.alts?.length ? c.alts.length + 1 : 0)

const pick = (c: WithAlternates): Omit<ClipAlternate, 'id'> => ({
  sourceId: c.sourceId,
  ...(c.in ? { in: c.in } : {}),
  ...(c.title ? { title: c.title } : {})
})

function apply(c: WithAlternates, a: Omit<ClipAlternate, 'id'>): void {
  c.sourceId = a.sourceId
  if (a.in) c.in = a.in
  else delete c.in
  if (a.title) c.title = a.title
  else delete c.title
}

function nextId(alts: ClipAlternate[]): string {
  let n = alts.length + 1
  while (alts.some((a) => a.id === `alt${n}`)) n++
  return `alt${n}`
}

/** Why an alternate can't be added (null: it can). */
export function addAlternateRefusal(c: WithAlternates, a: { sourceId: string | null }): string | null {
  if ((c.alts?.length ?? 0) >= MAX_ALTERNATES) return `A clip can hold at most ${MAX_ALTERNATES} alternates.`
  if (a.sourceId === null) return 'An alternate needs a media item.'
  return null
}

/** Stacks a new alternate behind the active choice (it does not become active). Returns its id, or null when refused. */
export function addAlternate(c: WithAlternates, a: Omit<ClipAlternate, 'id'>): string | null {
  if (addAlternateRefusal(c, a)) return null
  const alts = (c.alts ??= [])
  const id = nextId(alts)
  const entry: ClipAlternate = { id, sourceId: a.sourceId }
  if (a.in) entry.in = a.in
  if (a.title) entry.title = a.title
  if (a.kind) entry.kind = a.kind
  alts.push(entry)
  return id
}

/** Makes the next (or previous) stacked alternate active; the old active choice goes to the other end. Returns false with none stacked. */
export function cycleAlternate(c: WithAlternates, dir: 1 | -1 = 1): boolean {
  const alts = c.alts
  if (!alts?.length) return false
  const current = pick(c)
  if (dir === 1) {
    const next = alts.shift() as ClipAlternate
    alts.push({ id: next.id, ...current })
    apply(c, next)
    // keep the kind of the slot we left behind
    alts[alts.length - 1].kind = next.kind
  } else {
    const prev = alts.pop() as ClipAlternate
    alts.unshift({ id: prev.id, ...current, kind: prev.kind })
    apply(c, prev)
  }
  for (const a of alts) if (a.kind === undefined) delete a.kind
  return true
}

/** `cycleAlternate` for a music piece, whose `in` is always a number (0 when the choice starts at the top of its track). */
export function cycleMusicAlternate(c: WithAlternates & { in: number }, dir: 1 | -1 = 1): boolean {
  const ok = cycleAlternate(c, dir)
  c.in ??= 0
  return ok
}

/** Makes the stacked alternate `id` active (cycling forward until it is). */
export function selectAlternate(c: WithAlternates, id: string): boolean {
  const alts = c.alts
  if (!alts?.some((a) => a.id === id)) return false
  for (let i = 0; i < alts.length && alts[0].id !== id; i++) cycleAlternate(c, 1)
  return cycleAlternate(c, 1)
}

/** Removes one stacked alternate. */
export function removeAlternate(c: WithAlternates, id: string): boolean {
  const i = c.alts?.findIndex((a) => a.id === id) ?? -1
  if (i < 0 || !c.alts) return false
  c.alts.splice(i, 1)
  if (!c.alts.length) delete c.alts
  return true
}

/** Pick-final: keeps the active choice and drops the stack (undo restores it). Returns how many were dropped. */
export function pickFinal(c: WithAlternates): number {
  const n = c.alts?.length ?? 0
  delete c.alts
  return n
}

/** Drops alternates that point at media no longer in the project (the active choice is never touched). */
export function cleanAlternates(c: WithAlternates, has: (sourceId: string) => boolean): void {
  if (!c.alts) return
  const ok = c.alts.filter((a) => a && typeof a.id === 'string' && a.sourceId !== null && has(a.sourceId))
  if (ok.length) c.alts = ok
  else delete c.alts
}
