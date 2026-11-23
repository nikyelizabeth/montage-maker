import type { Arrangement, ClipInstance, Scene, ScenePanel, Sequence } from '../montage/model'
import { MAIN_SEQUENCE_ID } from '../montage/model'
import { expandMulticam, projectFps } from './multicamExpand'
import { MAX_SEQUENCES, newSequenceId, sequenceArrangement, sequenceReferrers } from './sequences'

/**
 * Compound clips (4848): a group of back-to-back clips of one lane becomes ONE clip (`sequenceRef`)
 * that plays a hidden sequence holding the original children with offsets relative to the group start.
 * Move, trim, duplicate and effects are the ordinary clip operations on the host clip; ungroup puts the
 * children back. Pure helpers over plain project data (also run on immer drafts).
 */

/** Deepest allowed nesting of compound clips (a compound inside a compound ...). */
export const MAX_COMPOUND_DEPTH = 16
/** Clips examined while validating the reference graph; a corrupt or huge graph is refused, never walked unbounded. */
export const MAX_COMPOUND_WORK = 200_000

interface Host {
  arrangement: Arrangement
  sequences?: Sequence[]
  mainSequenceName?: string
  render?: { fps?: number }
  /** Library items: multicam angles whose item is absent or `missing` expand to a gap (black), not their source. */
  media?: ReadonlyArray<{ id: string; missing?: boolean }>
}

export type CompoundProblem = { kind: 'missing' | 'cycle' | 'depth' | 'malformed' | 'budget'; message: string }

const round9 = (n: number): number => Math.round(n * 1e9) / 1e9

/** Sequence ids a clip list points at (clips of every scene and panel). `work` counts clips looked at. */
function refsOf(a: Arrangement | undefined, work: { n: number }): { refs: string[]; bad: boolean } {
  const refs: string[] = []
  if (!a || !Array.isArray(a.scenes)) return { refs, bad: true }
  for (const s of a.scenes) {
    if (!s || !Array.isArray(s.panels)) return { refs, bad: true }
    for (const pn of s.panels) {
      if (!pn || !Array.isArray(pn.clips)) return { refs, bad: true }
      for (const c of pn.clips) {
        if (++work.n > MAX_COMPOUND_WORK) return { refs, bad: true }
        if (c && typeof c.sequenceRef === 'string') refs.push(c.sequenceRef)
      }
    }
  }
  return { refs, bad: false }
}

/**
 * Checks the whole reference graph (every clip's `sequenceRef`) before anything traverses it: no self or
 * cyclic reference, no reference to a missing or unreadable sequence, nesting no deeper than
 * MAX_COMPOUND_DEPTH, total work bounded. Returns null when sound. Iterative (no recursion).
 */
export function compoundProblem(p: Host): CompoundProblem | null {
  const work = { n: 0 }
  const edges = new Map<string, string[]>()
  const ids = [MAIN_SEQUENCE_ID, ...(p.sequences ?? []).map((s) => s.id)]
  for (const id of ids) {
    const a = sequenceArrangement(p, id)
    if (!a) {
      if (id === MAIN_SEQUENCE_ID) return { kind: 'malformed', message: 'The primary sequence is damaged.' }
      edges.set(id, [])
      continue
    }
    const r = refsOf(a, work)
    if (r.bad) return { kind: work.n > MAX_COMPOUND_WORK ? 'budget' : 'malformed', message: work.n > MAX_COMPOUND_WORK ? 'The project is too large to check its compound clips.' : `Sequence ${id} is damaged.` }
    edges.set(id, r.refs)
  }
  for (const [id, to] of edges)
    for (const t of to) {
      if (t === id) return { kind: 'cycle', message: `A compound clip in ${id} plays its own sequence.` }
      if (!edges.has(t)) return { kind: 'missing', message: `A compound clip in ${id} points at a sequence (${t}) that is not in the project.` }
      if (t === MAIN_SEQUENCE_ID) return { kind: 'cycle', message: 'A compound clip plays the primary sequence.' }
    }
  // Depth-first with an explicit stack: colour 1 = on the current path, 2 = finished.
  const colour = new Map<string, 1 | 2>()
  const depthOf = new Map<string, number>()
  for (const root of edges.keys()) {
    if (colour.get(root) === 2) continue
    const stack: { id: string; i: number }[] = [{ id: root, i: 0 }]
    colour.set(root, 1)
    while (stack.length) {
      if (++work.n > MAX_COMPOUND_WORK * 2) return { kind: 'budget', message: 'The project is too large to check its compound clips.' }
      const top = stack[stack.length - 1]
      const to = edges.get(top.id)!
      if (top.i < to.length) {
        const next = to[top.i++]
        const c = colour.get(next)
        if (c === 1) return { kind: 'cycle', message: `Compound clips form a loop through ${next}.` }
        if (c !== 2) {
          if (stack.length >= MAX_COMPOUND_DEPTH) return { kind: 'depth', message: `Compound clips are nested more than ${MAX_COMPOUND_DEPTH} deep.` }
          colour.set(next, 1)
          stack.push({ id: next, i: 0 })
        }
      } else {
        let d = 0
        for (const t of to) d = Math.max(d, (depthOf.get(t) ?? 0) + 1)
        depthOf.set(top.id, d)
        colour.set(top.id, 2)
        stack.pop()
      }
    }
  }
  for (const d of depthOf.values()) if (d > MAX_COMPOUND_DEPTH) return { kind: 'depth', message: `Compound clips are nested more than ${MAX_COMPOUND_DEPTH} deep.` }
  return null
}

const plainTrim = (c: ClipInstance): boolean => !c.reverse && !c.boomerang

/** Child clip `k` of a compound, cut to the host's window [win0, win1) of inner time and placed at `at`. Null: outside or not cuttable. */
function windowChild(k: ClipInstance, win0: number, win1: number, at: number): ClipInstance | null {
  const s0 = Math.max(k.start, win0)
  const s1 = Math.min(round9(k.start + k.duration), win1)
  if (s1 - s0 <= 1e-9) return null
  const whole = s0 === k.start && s1 === round9(k.start + k.duration)
  if (!whole && !plainTrim(k)) return null
  const c = clone(k)
  c.start = round9(at + (s0 - win0))
  c.duration = round9(s1 - s0)
  if (!whole) {
    c.in = round9((k.in ?? 0) + (s0 - k.start) * (k.speed && k.speed > 0 ? k.speed : 1))
    if (c.hold > c.duration) c.hold = c.duration
  }
  return c
}

/**
 * The arrangement preview and export play: every compound host clip (`sequenceRef`) replaced, recursively,
 * by the clips of its sequence inside the host's window [in, in + duration). One shared flattening, so
 * preview and export agree. A broken reference graph (missing, cyclic, too deep) leaves the arrangement
 * untouched: the host clips stay and play as empty filler. Pure; never mutates `p`.
 */
export function flattenCompounds(p: Host): Arrangement {
  const flat = flattenSequences(p)
  if (!flat.multicam?.length) return flat
  const hit = multicamMemo.get(flat)
  const sig = mediaSig(p.media)
  if (hit && hit.sig === sig) return hit.out
  const available = p.media ? new Set(p.media.map((m) => m.id)) : undefined
  const online = p.media ? new Set(p.media.filter((m) => !m.missing).map((m) => m.id)) : undefined
  const out = expandMulticam(flat, { fps: projectFps(p.render), available, online })
  multicamMemo.set(flat, { sig, out })
  return out
}

/** Online state can flip in place, so the cache keys on the item ids and which are missing. */
const mediaSig = (m: Host['media']): string => (m ? m.map((x) => (x.missing ? '!' : '') + x.id).join(',') : '')
const multicamMemo = new WeakMap<Arrangement, { sig: string; out: Arrangement }>()

function flattenSequences(p: Host): Arrangement {
  const a = p.arrangement
  if (!a.scenes.some((s) => s.panels.some((pn) => pn.clips.some((c) => c.sequenceRef)))) return a
  const hit = flatMemo.get(a)
  if (hit && hit.seqs === p.sequences) return hit.out
  const out = flattenNow(p)
  flatMemo.set(a, { seqs: p.sequences, out })
  return out
}

/** Same arrangement + same sequences list = same flattened result object (callers key caches on identity). */
const flatMemo = new WeakMap<Arrangement, { seqs: Sequence[] | undefined; out: Arrangement }>()

function flattenNow(p: Host): Arrangement {
  const a = p.arrangement
  if (compoundProblem(p)) return a
  const expand = (clips: ClipInstance[], depth: number): ClipInstance[] => {
    const out: ClipInstance[] = []
    for (const c of clips) {
      if (!c.sequenceRef) {
        out.push(c)
        continue
      }
      const inner = sequenceArrangement(p, c.sequenceRef)
      const kids = inner?.scenes[0]?.panels[0]?.clips
      if (!inner || !kids || depth >= MAX_COMPOUND_DEPTH) {
        out.push(c)
        continue
      }
      const win0 = c.in ?? 0
      const flat = expand(kids, depth + 1)
      for (const k of flat) {
        const w = windowChild(k, win0, round9(win0 + c.duration), c.start)
        if (w) out.push(w)
      }
    }
    return out.sort((x, y) => x.start - y.start)
  }
  return {
    ...a,
    scenes: a.scenes.map((s) => ({ ...s, panels: s.panels.map((pn) => (pn.clips.some((c) => c.sequenceRef) ? { ...pn, clips: expand(pn.clips, 0) } : pn)) }))
  }
}

export interface GroupTarget {
  scene: string
  panel: string
  clips: string[]
}

function lane(p: Host, scene: string, panel: string): { scene: Scene; panel: ScenePanel } | null {
  const s = p.arrangement.scenes.find((x) => x.id === scene)
  const pn = s?.panels.find((x) => x.id === panel)
  return s && pn && pn.mirrorOf === null ? { scene: s, panel: pn } : null
}

/** Why these clips cannot be grouped (null: they can). They must be 2+ clips, back to back in one lane. */
export function groupRefusal(p: Host, t: GroupTarget): string | null {
  const l = lane(p, t.scene, t.panel)
  if (!l) return 'The lane to group in is not there.'
  if (new Set(t.clips).size !== t.clips.length) return 'A clip is listed twice.'
  if (t.clips.length < 2) return 'Pick at least two clips to group.'
  const at = t.clips.map((id) => l.panel.clips.findIndex((c) => c.id === id))
  if (at.some((i) => i < 0)) return 'A clip to group is no longer there.'
  const sorted = [...at].sort((a, b) => a - b)
  if (sorted.some((v, i) => i > 0 && v !== sorted[i - 1] + 1)) return 'Group clips that are next to each other in the same lane.'
  if ((p.sequences?.length ?? 0) + 1 >= MAX_SEQUENCES) return `A project can have at most ${MAX_SEQUENCES} sequences.`
  const probe = compoundProblem(p)
  return probe ? `Fix the project first: ${probe.message}` : null
}

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T

/** Replaces the clips with one compound clip; returns the new clip id and its sequence id. */
export function groupClips(p: Host, t: GroupTarget): { clip: string; sequence: string } | null {
  if (groupRefusal(p, t)) return null
  const l = lane(p, t.scene, t.panel)!
  const first = Math.min(...t.clips.map((id) => l.panel.clips.findIndex((c) => c.id === id)))
  const members = l.panel.clips.slice(first, first + t.clips.length)
  const base = members[0].start
  const span = round9(members.reduce((n, c) => n + c.duration, 0))
  const children = members.map((c) => ({ ...clone(c), start: round9(c.start - base) }))
  const seqId = newSequenceId(p)
  const used = new Set(l.panel.clips.map((c) => c.id))
  let n = 1
  while (used.has(`${l.panel.id}.c${n}`)) n++
  const hostId = `${l.panel.id}.c${n}`
  const shell: ScenePanel = {
    id: l.panel.id,
    index: l.panel.index,
    mirrorOf: null,
    flip: l.panel.flip,
    offset: 0,
    length: span,
    clips: children as ClipInstance[],
    itemCount: new Set(children.filter((c) => c.sourceId).map((c) => c.sourceId)).size,
    passLength: span
  }
  const inner: Scene = { id: 's1', start: 0, duration: span, layout: clone(l.scene.layout), panels: [shell] }
  const seq: Sequence = {
    id: seqId,
    name: `Compound ${seqId.slice(3)}`,
    compound: true,
    arrangement: { scenes: [inner], duration: span, mediaDuration: span, audioDuration: 0, unusedCount: 0, generatedFrom: '', edited: true }
  }
  p.sequences = [...(p.sequences ?? []), seq]
  const host: ClipInstance = { id: hostId, sourceId: null, start: base, duration: span, hold: 0, filter: 'none', sequenceRef: seqId }
  l.panel.clips.splice(first, t.clips.length, host)
  return { clip: hostId, sequence: seqId }
}

/** Why a compound clip cannot be ungrouped (null: it can). */
export function ungroupRefusal(p: Host, scene: string, panel: string, clip: string): string | null {
  const l = lane(p, scene, panel)
  const c = l?.panel.clips.find((x) => x.id === clip)
  if (!l || !c) return 'The clip is no longer there.'
  if (!c.sequenceRef) return 'That clip is not a compound clip.'
  const a = sequenceArrangement(p, c.sequenceRef)
  if (!a) return 'The sequence inside this compound clip is missing or damaged.'
  if (a.scenes.length !== 1 || a.scenes[0].panels.length !== 1 || a.scenes[0].panels[0].mirrorOf !== null) return 'This compound clip was edited as a sequence; open it there instead of ungrouping.'
  return compoundProblem(p) ? `Fix the project first: ${compoundProblem(p)!.message}` : null
}

/** Puts the children back in the lane, in place of the compound clip. Returns the restored clip ids. */
export function ungroupClip(p: Host, scene: string, panel: string, clip: string): string[] | null {
  if (ungroupRefusal(p, scene, panel, clip)) return null
  const l = lane(p, scene, panel)!
  const at = l.panel.clips.findIndex((x) => x.id === clip)
  const host = l.panel.clips[at]
  const ref = host.sequenceRef!
  const kids = sequenceArrangement(p, ref)!.scenes[0].panels[0].clips
  const used = new Set(l.panel.clips.filter((c) => c.id !== clip).map((c) => c.id))
  const out = kids.map((k) => {
    const c = { ...clone(k), start: round9(k.start + host.start) } as ClipInstance
    let id = c.id
    for (let n = 1; used.has(id); n++) id = `${c.id}.u${n}`
    used.add(id)
    c.id = id
    return c
  })
  l.panel.clips.splice(at, 1, ...out)
  // The hidden sequence goes with the last clip that used it; a copy of the compound clip keeps it alive.
  if (!sequenceReferrers(p, ref).length) {
    const s = p.sequences?.find((x) => x.id === ref)
    if (s && s.compound === true) {
      const rest = p.sequences!.filter((x) => x.id !== ref)
      if (rest.length) p.sequences = rest
      else delete p.sequences
    }
  }
  return out.map((c) => c.id)
}
