import type { Arrangement, MulticamAngle, MulticamGroup, MulticamSwitch } from '../montage/model'

/**
 * Multicam model (MC-model): groups of synchronised angles that REFERENCE project media, a reference-audio
 * choice, per-angle source offsets and switch events, stored on `Arrangement.multicam`. Pure helpers over plain
 * data (also run on immer drafts); every op returns new data and never mutates its input. Machine timecode
 * sync (`timecodeSyncSettings`) is unrelated, and the Music Video CM-3 takes stay a separate assist.
 */

/** Project `requires` feature: an older build opens such a file but will not save over it. */
export const MULTICAM_FEATURE = 'multicam'

/** Sanity bounds (data hygiene, not a product angle limit: resource admission is decided at run time). */
export const MULTICAM_MAX_GROUPS = 256
export const MULTICAM_MAX_ANGLES = 1024
export const MULTICAM_MAX_SWITCHES = 100_000
export const MULTICAM_NAME_MAX = 80
export const MULTICAM_OFFSET_MAX = 86_400

export type AngleState = 'ready' | 'offline' | 'absent'

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
const num = (x: unknown, lo: number, hi: number): number | null => (typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : null)
const round6 = (n: number): number => Math.round(n * 1e6) / 1e6
const cleanName = (raw: unknown, fallback: string): string => {
  const s = typeof raw === 'string' ? raw.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, MULTICAM_NAME_MAX) : ''
  return s || fallback
}

function cleanAngles(raw: unknown): MulticamAngle[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: MulticamAngle[] = []
  for (const e of raw) {
    if (out.length >= MULTICAM_MAX_ANGLES) break
    if (!isObj(e) || typeof e.id !== 'string' || !e.id || seen.has(e.id) || typeof e.sourceId !== 'string' || !e.sourceId) continue
    seen.add(e.id)
    const offset = num(e.offset, -MULTICAM_OFFSET_MAX, MULTICAM_OFFSET_MAX)
    out.push({ ...(e as MulticamAngle), offset: offset === null ? 0 : round6(offset) })
  }
  return out
}

function cleanSwitches(raw: unknown, angleIds: Set<string>): MulticamSwitch[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: MulticamSwitch[] = []
  for (const e of raw) {
    if (out.length >= MULTICAM_MAX_SWITCHES) break
    if (!isObj(e) || typeof e.id !== 'string' || !e.id || seen.has(e.id) || typeof e.angleId !== 'string' || !angleIds.has(e.angleId)) continue
    const at = num(e.at, 0, MULTICAM_OFFSET_MAX)
    if (at === null) continue
    seen.add(e.id)
    out.push({ ...(e as MulticamSwitch), at: round6(at) })
  }
  return out.sort((a, b) => a.at - b.at)
}

/**
 * Groups from a file: junk and duplicate ids are dropped, unknown fields are kept, offsets/times are
 * clamped, switches pointing at a missing angle are dropped, and a reference-audio id that names no angle
 * is cleared. A switch's source is never rewritten. Absent/empty: undefined.
 */
export function cleanMulticam(raw: unknown): MulticamGroup[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const seen = new Set<string>()
  const out: MulticamGroup[] = []
  for (const e of raw) {
    if (out.length >= MULTICAM_MAX_GROUPS) break
    if (!isObj(e) || typeof e.id !== 'string' || !e.id || seen.has(e.id)) continue
    seen.add(e.id)
    const angles = cleanAngles(e.angles)
    const ids = new Set(angles.map((a) => a.id))
    const g: MulticamGroup = { ...(e as MulticamGroup), id: e.id, name: cleanName(e.name, e.id), angles, switches: cleanSwitches(e.switches, ids) }
    if (typeof g.referenceAudioAngleId !== 'string' || !ids.has(g.referenceAudioAngleId)) delete g.referenceAudioAngleId
    out.push(g)
  }
  return out.length ? out : undefined
}

/** True when the arrangement has multicam data (stamps MULTICAM_FEATURE). */
export function arrangementUsesMulticam(a: Pick<Arrangement, 'multicam'>): boolean {
  return Array.isArray(a.multicam) && a.multicam.length > 0
}

/**
 * State of an angle against the sources that exist (`available`) and are reachable (`online`, a subset or
 * absent = all reachable). A gone source is 'absent', an unreachable one 'offline'; nothing else is ever
 * substituted: callers show the state and play silence/black or ask.
 */
export function angleState(angle: Pick<MulticamAngle, 'sourceId'>, available: ReadonlySet<string>, online?: ReadonlySet<string>): AngleState {
  if (!available.has(angle.sourceId)) return 'absent'
  if (online && !online.has(angle.sourceId)) return 'offline'
  return 'ready'
}

function nextId(prefix: string, used: Iterable<string>): string {
  const set = new Set(used)
  let n = 1
  while (set.has(`${prefix}${n}`)) n++
  return `${prefix}${n}`
}

const withGroup = (groups: MulticamGroup[] | undefined, id: string, f: (g: MulticamGroup) => MulticamGroup | null): MulticamGroup[] | undefined => {
  const list = groups ?? []
  if (!list.some((g) => g.id === id)) return groups
  const next = list.flatMap((g) => (g.id === id ? [f(g)].filter((x): x is MulticamGroup => !!x) : [g]))
  return next.length ? next : undefined
}

/** A new empty group; `id` is chosen like `mc<n>`. */
export function addGroup(groups: MulticamGroup[] | undefined, name?: string): { groups: MulticamGroup[]; id: string } | null {
  const list = groups ?? []
  if (list.length >= MULTICAM_MAX_GROUPS) return null
  const id = nextId('mc', list.map((g) => g.id))
  return { groups: [...list, { id, name: cleanName(name, `Multicam ${list.length + 1}`), angles: [], switches: [] }], id }
}

export function removeGroup(groups: MulticamGroup[] | undefined, id: string): MulticamGroup[] | undefined {
  return withGroup(groups, id, () => null)
}

/** Adds an angle for a media item; the first angle becomes the reference audio. Ids never reuse a removed one while others exist. */
export function addAngle(groups: MulticamGroup[] | undefined, groupId: string, sourceId: string, opts: { label?: string; offset?: number } = {}): { groups: MulticamGroup[]; angleId: string } | null {
  const g = groups?.find((x) => x.id === groupId)
  if (!g || !sourceId || g.angles.length >= MULTICAM_MAX_ANGLES) return null
  const angleId = nextId('a', g.angles.map((a) => a.id))
  const offset = num(opts.offset, -MULTICAM_OFFSET_MAX, MULTICAM_OFFSET_MAX) ?? 0
  const angle: MulticamAngle = { id: angleId, sourceId, ...(opts.label ? { label: cleanName(opts.label, '') } : {}), offset: round6(offset) }
  const next = withGroup(groups, groupId, (x) => ({ ...x, angles: [...x.angles, angle], ...(x.referenceAudioAngleId ? {} : { referenceAudioAngleId: angleId }) }))
  return next ? { groups: next, angleId } : null
}

/** Removes an angle and the switches that used it; the reference audio moves to none if it was this angle. */
export function removeAngle(groups: MulticamGroup[] | undefined, groupId: string, angleId: string): MulticamGroup[] | undefined {
  return withGroup(groups, groupId, (g) => {
    const { referenceAudioAngleId, ...rest } = g
    return {
      ...rest,
      angles: g.angles.filter((a) => a.id !== angleId),
      switches: g.switches.filter((s) => s.angleId !== angleId),
      ...(referenceAudioAngleId && referenceAudioAngleId !== angleId ? { referenceAudioAngleId } : {})
    }
  })
}

/** Chooses the reference-audio angle (null clears it); an unknown angle is refused. */
export function setReferenceAudio(groups: MulticamGroup[] | undefined, groupId: string, angleId: string | null): MulticamGroup[] | undefined {
  const g = groups?.find((x) => x.id === groupId)
  if (!g || (angleId !== null && !g.angles.some((a) => a.id === angleId))) return groups
  return withGroup(groups, groupId, (x) => {
    const { referenceAudioAngleId: _r, ...rest } = x
    return angleId === null ? rest : { ...rest, referenceAudioAngleId: angleId }
  })
}

/** Sets an angle's source offset in seconds (clamped); non-finite values are refused. */
export function setAngleOffset(groups: MulticamGroup[] | undefined, groupId: string, angleId: string, offset: number): MulticamGroup[] | undefined {
  const o = num(offset, -MULTICAM_OFFSET_MAX, MULTICAM_OFFSET_MAX)
  if (o === null) return groups
  return withGroup(groups, groupId, (g) => ({ ...g, angles: g.angles.map((a) => (a.id === angleId ? { ...a, offset: round6(o) } : a)) }))
}

/** Adds a switch event (kept sorted by time); an unknown angle or bad time is refused. */
export function addSwitch(groups: MulticamGroup[] | undefined, groupId: string, at: number, angleId: string, take?: MulticamSwitch['take']): { groups: MulticamGroup[]; switchId: string } | null {
  const g = groups?.find((x) => x.id === groupId)
  const t = num(at, 0, MULTICAM_OFFSET_MAX)
  if (!g || t === null || !g.angles.some((a) => a.id === angleId) || g.switches.length >= MULTICAM_MAX_SWITCHES) return null
  const switchId = nextId('s', g.switches.map((s) => s.id))
  const sw: MulticamSwitch = { id: switchId, at: round6(t), angleId, ...(take && take !== 'both' ? { take } : {}) }
  const next = withGroup(groups, groupId, (x) => ({ ...x, switches: [...x.switches, sw].sort((a, b) => a.at - b.at) }))
  return next ? { groups: next, switchId } : null
}

export function removeSwitch(groups: MulticamGroup[] | undefined, groupId: string, switchId: string): MulticamGroup[] | undefined {
  return withGroup(groups, groupId, (g) => ({ ...g, switches: g.switches.filter((s) => s.id !== switchId) }))
}
