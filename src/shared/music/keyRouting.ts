/**
 * Sidechain key routing of the built-in compressor and gate (R12b-strip-sidechain-routing), pure.
 *
 * A compressor or gate insert may name another track in `keyFrom`: its detector then listens to that track's POST-FADER
 * signal (what is heard from it). For the engine a key is one more routing edge (source -> keyed track): the source must be
 * rendered first, so key edges take part in the mix order and in the loop checks next to outputs and sends.
 *
 * Stored data is never refused for a dangling or looping key (the project still opens, the key is kept in the file): such a
 * key is simply not played (`keyEdges` leaves it out, the insert then keys from its own input as "External with nothing
 * connected" does). Only an edit that sets a NEW key is checked (`keyFromProblem`).
 *
 * Self-contained on purpose (no value import from model.ts, which imports this file).
 */

/** Insert types with a sidechain key input (native kinds 4 and 6). */
export const KEY_INSERT_TYPES: readonly string[] = ['compressor', 'gate']
/** Track types that cannot be a key source: a folder has no output of its own. */
const NO_KEY_SOURCE_TYPES: readonly string[] = ['folder']
const MASTER = 'master'

interface KeyInsertLike { id?: unknown; type?: unknown; keyFrom?: unknown }
export interface KeyTrackLike {
  id: string
  type?: unknown
  output?: { to?: unknown }
  sends?: ReadonlyArray<{ to?: unknown }>
  inserts?: ReadonlyArray<KeyInsertLike>
}
/** One key edge: `from` (source track id) keys insert `insertId` at chain position `pos` of track `to`. */
export interface KeyEdge { from: string; to: string; insertId: string; pos: number }

/** True when an insert of this type can take a key from another track. */
export const insertTakesKey = (type: unknown): boolean => typeof type === 'string' && KEY_INSERT_TYPES.includes(type)

/** Every key stored on a keyable insert, valid or not, in track then chain order. */
export function storedKeyEdges(tracks: ReadonlyArray<KeyTrackLike>): KeyEdge[] {
  const out: KeyEdge[] = []
  for (const t of tracks) {
    ;(Array.isArray(t.inserts) ? t.inserts : []).forEach((x, pos) => {
      if (insertTakesKey(x?.type) && typeof x.keyFrom === 'string') out.push({ from: x.keyFrom, to: t.id, insertId: String(x.id), pos })
    })
  }
  return out
}

/** Output target (not master) and send targets of a track: the routing edges it starts. */
function feedsOf(t: KeyTrackLike): string[] {
  const out: string[] = []
  const o = t.output?.to
  if (typeof o === 'string' && o !== MASTER) out.push(o)
  for (const x of Array.isArray(t.sends) ? t.sends : []) if (typeof x?.to === 'string') out.push(x.to)
  return out
}

/** Adjacency of outputs + sends + the given key edges. */
function adjacency(tracks: ReadonlyArray<KeyTrackLike>, keys: ReadonlyArray<KeyEdge>): Map<string, string[]> {
  const adj = new Map<string, string[]>()
  for (const t of tracks) adj.set(t.id, feedsOf(t))
  for (const k of keys) adj.get(k.from)?.push(k.to)
  return adj
}

/** True when `from` reaches `to` (`from === to` counts). Cycle-safe. */
function reaches(adj: Map<string, string[]>, from: string, to: string): boolean {
  const seen = new Set<string>()
  const stack = [from]
  while (stack.length > 0) {
    const cur = stack.pop() as string
    if (cur === to) return true
    if (seen.has(cur)) continue
    seen.add(cur)
    stack.push(...(adj.get(cur) ?? []))
  }
  return false
}

/** Why a stored key cannot play (null: fine), ignoring loops. */
function edgeShapeProblem(byId: Map<string, KeyTrackLike>, e: KeyEdge): string | null {
  if (e.from === MASTER) return 'the master cannot be a key source'
  if (e.from === e.to) return 'a track cannot key itself'
  const src = byId.get(e.from)
  if (!src) return 'the key source track does not exist'
  if (NO_KEY_SOURCE_TYPES.includes(String(src.type))) return 'a folder cannot be a key source'
  return null
}

/**
 * The key edges the engine plays: stored keys whose source exists, is not the keyed track, the master or a folder, and that
 * close no loop with outputs, sends and the keys accepted before them (track then chain order, so the result is stable).
 */
export function keyEdges(s: { tracks: ReadonlyArray<KeyTrackLike> }): KeyEdge[] {
  const byId = new Map(s.tracks.map((t) => [t.id, t]))
  const accepted: KeyEdge[] = []
  for (const e of storedKeyEdges(s.tracks)) {
    if (edgeShapeProblem(byId, e)) continue
    if (reaches(adjacency(s.tracks, accepted), e.to, e.from)) continue
    accepted.push(e)
  }
  return accepted
}

/** Stored keys that do not play (dangling, self, master, folder or looping), for a load warning. */
export function droppedKeyEdges(s: { tracks: ReadonlyArray<KeyTrackLike> }): KeyEdge[] {
  const kept = new Set(keyEdges(s).map((e) => `${e.to}\u0000${e.insertId}`))
  return storedKeyEdges(s.tracks).filter((e) => !kept.has(`${e.to}\u0000${e.insertId}`))
}

/** True when `from` reaches `to` through outputs, sends AND the playing key edges (for the send/output loop checks). */
export function feedsReachWithKeys(s: { tracks: ReadonlyArray<KeyTrackLike> }, from: string, to: string): boolean {
  return reaches(adjacency(s.tracks, keyEdges(s)), from, to)
}

/**
 * Why `keyFrom` cannot be set on an insert of type `type` on track `target` (null: allowed). `target` "@master" is refused:
 * the master chain has no key input from tracks (every track feeds it, so any key would be a loop).
 */
export function keyFromProblem(s: { tracks: ReadonlyArray<KeyTrackLike> }, target: string, type: unknown, keyFrom: string): string | null {
  if (target === '@master') return 'the master chain cannot take a key from a track'
  if (!insertTakesKey(type)) return 'only the compressor and the gate take a key input'
  const byId = new Map(s.tracks.map((t) => [t.id, t]))
  if (!byId.has(target)) return 'no such track'
  const shape = edgeShapeProblem(byId, { from: keyFrom, to: target, insertId: '', pos: 0 })
  if (shape) return shape
  if (reaches(adjacency(s.tracks, keyEdges(s)), target, keyFrom)) return 'that key would make a loop (the source is fed by this track)'
  return null
}

/**
 * An insert without its sidechain key. A key names a track of THIS project, so presets, track transfers to another project and
 * imports never carry one (the copy keys from its own input until a source is picked again).
 */
export function withoutKey<T extends { keyFrom?: unknown }>(ins: T): T {
  if (!('keyFrom' in ins)) return ins
  const { keyFrom: _k, ...rest } = ins
  return rest as T
}

/**
 * The stored key of insert `insertId` on `target` (null: none) and whether the engine plays it; `reason` says why not (the
 * Key source picker's tooltip; the strip shows its key mark only for a key that plays).
 */
export function keyStatus(s: { tracks: ReadonlyArray<KeyTrackLike> }, target: string, insertId: string): { from: string; plays: boolean; reason: string | null } | null {
  const mine = (k: KeyEdge): boolean => k.to === target && k.insertId === insertId
  const e = storedKeyEdges(s.tracks).find(mine)
  if (!e) return null
  if (keyEdges(s).some(mine)) return { from: e.from, plays: true, reason: null }
  const shape = edgeShapeProblem(new Map(s.tracks.map((t) => [t.id, t])), e)
  return { from: e.from, plays: false, reason: shape ?? 'that key would make a loop with another key or route' }
}

/** The tracks a keyed insert on `target` may listen to, in stored order (for the Key source picker). */
export function keySourceCandidates(s: { tracks: ReadonlyArray<KeyTrackLike & { name?: unknown }> }, target: string, type: unknown): Array<{ id: string; name: string }> {
  return s.tracks
    .filter((t) => keyFromProblem(s, target, type, t.id) === null)
    .map((t) => ({ id: t.id, name: typeof t.name === 'string' ? t.name : t.id }))
}
