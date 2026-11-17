/**
 * Named non-destructive ranges of a library / project media item (1.6.18 CE-subclips-ranges).
 * Stored on `MediaItem.subclips`; the same source file/asset is referenced (no sidecar).
 * Protected media keeps subclips inside the encrypted project. Pure: no I/O.
 */

export interface Subclip {
  id: string
  name: string
  /** Source seconds. */
  in: number
  /** Source seconds, after `in`. */
  out: number
}

export const MAX_SUBCLIPS = 200
export const SUBCLIP_NAME_MAX = 120
/** Shortest range worth keeping (one frame at 100 fps). */
export const SUBCLIP_MIN = 0.01
export const SUBCLIP_FEATURE = 'core-edit-subclips'

const round3 = (n: number): number => Math.round(n * 1000) / 1000

/** One-line name: no control characters, bounded. */
export function cleanSubclipName(raw: unknown): string {
  // eslint-disable-next-line no-control-regex
  return typeof raw === 'string' ? raw.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, SUBCLIP_NAME_MAX).trim() : ''
}

export function newSubclipId(list: readonly Subclip[] | undefined): string {
  const used = new Set((list ?? []).map((s) => s.id))
  for (let i = (list?.length ?? 0) + 1; ; i++) if (!used.has(`sc${i}`)) return `sc${i}`
}

/**
 * Reads stored subclips from an untrusted value. Drops bad rows; clamps to `duration` when known;
 * dangling / empty ranges are omitted. Undefined when none remain (omit on save).
 */
export function cleanSubclips(raw: unknown, duration: number | null): Subclip[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const max = duration !== null && Number.isFinite(duration) && duration > 0 ? duration : Infinity
  const out: Subclip[] = []
  const ids = new Set<string>()
  for (const r of raw.slice(0, MAX_SUBCLIPS)) {
    if (!r || typeof r !== 'object') continue
    const o = r as Record<string, unknown>
    if (typeof o.id !== 'string' || !o.id || ids.has(o.id)) continue
    if (typeof o.in !== 'number' || !Number.isFinite(o.in) || o.in < 0) continue
    if (typeof o.out !== 'number' || !Number.isFinite(o.out)) continue
    const start = Math.min(round3(o.in), max)
    const end = Math.min(round3(o.out), max)
    if (end - start < SUBCLIP_MIN) continue
    ids.add(o.id)
    const name = cleanSubclipName(o.name) || 'Subclip'
    out.push({ id: o.id, name, in: start, out: end })
  }
  return out.length ? out : undefined
}

/** Clamp an existing list after relink when the source length changed. */
export function clampSubclips(list: readonly Subclip[] | undefined, duration: number | null): Subclip[] | undefined {
  return cleanSubclips(list, duration)
}

export interface SubclipTrim {
  /** Source In for `ClipInstance.in`. */
  trimIn: number
  /** Timeline / source span at speed 1. */
  seconds: number
}

/** Handles for insertClips / addTrimmedClip. Null when the range is unusable. */
export function subclipTrim(s: Pick<Subclip, 'in' | 'out'>, duration: number | null = null): SubclipTrim | null {
  const max = duration !== null && Number.isFinite(duration) && duration > 0 ? duration : Infinity
  const start = Math.min(Math.max(0, s.in), max)
  const end = Math.min(Math.max(0, s.out), max)
  if (end - start < SUBCLIP_MIN) return null
  return { trimIn: round3(start), seconds: round3(end - start) }
}

/** Create a subclip record (does not mutate). Refuses crossed / empty / over-cap ranges. */
export function createSubclip(
  list: readonly Subclip[] | undefined,
  args: { name?: string; in: number; out: number },
  duration: number | null
): { ok: true; list: Subclip[]; created: Subclip } | { ok: false; error: string } {
  if ((list?.length ?? 0) >= MAX_SUBCLIPS) return { ok: false, error: `A clip can have at most ${MAX_SUBCLIPS} subclips.` }
  const max = duration !== null && Number.isFinite(duration) && duration > 0 ? duration : Infinity
  if (!Number.isFinite(args.in) || args.in < 0) return { ok: false, error: 'The In point must be a time at or after 0.' }
  if (!Number.isFinite(args.out) || args.out <= args.in) return { ok: false, error: 'The Out point must be after the In point.' }
  const start = Math.min(round3(args.in), max)
  const end = Math.min(round3(args.out), max)
  if (end - start < SUBCLIP_MIN) return { ok: false, error: 'That range is empty or outside the clip.' }
  const created: Subclip = {
    id: newSubclipId(list),
    name: cleanSubclipName(args.name) || 'Subclip',
    in: start,
    out: end
  }
  return { ok: true, list: [...(list ?? []), created], created }
}

export function renameSubclip(
  list: readonly Subclip[] | undefined,
  id: string,
  name: string
): { ok: true; list: Subclip[] } | { ok: false; error: string } {
  const i = list?.findIndex((s) => s.id === id) ?? -1
  if (i < 0 || !list) return { ok: false, error: 'That subclip is not there.' }
  const next = list.map((s, j) => (j === i ? { ...s, name: cleanSubclipName(name) || 'Subclip' } : s))
  return { ok: true, list: next }
}

export function removeSubclip(
  list: readonly Subclip[] | undefined,
  id: string
): { ok: true; list: Subclip[] | undefined } | { ok: false; error: string } {
  if (!list?.some((s) => s.id === id)) return { ok: false, error: 'That subclip is not there.' }
  const next = list.filter((s) => s.id !== id)
  return { ok: true, list: next.length ? next : undefined }
}

/** Returns `item` with `subclips` set or removed. */
export function withSubclips<T extends { subclips?: Subclip[] }>(item: T, subclips: Subclip[] | undefined): T {
  const { subclips: _old, ...rest } = item
  void _old
  return (subclips?.length ? { ...rest, subclips } : rest) as T
}

/** True when any media item carries at least one subclip (for `requires`). */
export function projectUsesSubclips(media: Array<{ subclips?: unknown }> | undefined): boolean {
  return !!media?.some((m) => Array.isArray(m.subclips) && m.subclips.length > 0)
}
