/**
 * Mixer VCA groups (G-4). A VCA is a control strip, not an audio bus: nothing is summed through it. It moves the level of
 * its member strips relative to their own faders (dB added), mutes them and solos them, and it can be automated. Members
 * keep their own fader positions, so taking a track out of a VCA, or deleting the VCA, puts the track back exactly where
 * its own fader is.
 *
 *  - Stored as `MusicSection.vcas` (written only through the `setVcas` command, which validates with `vcaListProblem`).
 *  - Nesting: a VCA may have a `parent` VCA; the parent controls everything its children control (depth capped).
 *  - Group attributes (`attrs`): which of level / mute / solo the VCA passes on. Absent = all.
 *  - A track reached through several VCAs gets each VCA once (the union of their chains, not a count of paths).
 *  - VCA automation: `volume` curves whose target is a VCA id. They are dB offsets like a track's volume lane.
 *
 * `applyVcas` is the only place the engine side reads VCAs: it folds them into the member tracks (fader dB, mute, solo,
 * and one summed volume lane per member, sample-exact against the engine's own lane evaluation) and drops the `vcas` key
 * and the VCA curves, so the graph builder and automation snapshot never see a VCA. The result applied again is unchanged.
 * Control plane only: pure functions, no IO; the audio thread just plays the resulting gains and lanes.
 */
import { automationRange, type AutomationCurve } from './automation'
import { compileCurve, SNAPSHOT_CAPS, snapshotValueAt } from './automationSnapshot'
import type { MusicCommand, MusicSection } from './model'
import { TempoMap } from './timebase'

import { VCA_ATTR_KEYS, VCA_CAPS, VCA_MAX_DB as MAX_GAIN_DB, VCA_MIN_DB as MIN_GAIN_DB, vcaListProblem, type VcaGroup } from './vcaModel'

export { VCA_CAPS, vcaListProblem }
export type { VcaAttrs, VcaGroup } from './vcaModel'
const ATTR_KEYS = VCA_ATTR_KEYS

/** The section's VCAs, validated (an unreadable list gives none: it is kept in the file, never rewritten here). */
export function readVcas(s: MusicSection): VcaGroup[] {
  const raw = (s as Record<string, unknown>).vcas
  if (raw === undefined || vcaListProblem(raw) !== null) return []
  return raw as VcaGroup[]
}

/** True when the section holds a VCA list this build cannot read (shown to the user; the data stays as it is). */
export function vcasUnreadable(s: MusicSection): boolean {
  const raw = (s as Record<string, unknown>).vcas
  return raw !== undefined && vcaListProblem(raw) !== null
}

const attrOn = (v: VcaGroup, k: (typeof ATTR_KEYS)[number]): boolean => v.attrs?.[k] !== false

/** `id` and its parent VCAs, nearest first. */
export function vcaAncestry(vcas: readonly VcaGroup[], id: string): VcaGroup[] {
  const byId = new Map(vcas.map((v) => [v.id, v]))
  const out: VcaGroup[] = []
  let at: string | null = id
  while (at !== null && out.length <= VCA_CAPS.depth) {
    const v = byId.get(at)
    if (!v || out.includes(v)) break
    out.push(v)
    at = v.parent ?? null
  }
  return out
}

/** Every VCA that controls `trackId` (directly or through a child VCA), each once. */
export function vcasOfTrack(vcas: readonly VcaGroup[], trackId: string): VcaGroup[] {
  const out: VcaGroup[] = []
  for (const v of vcas) {
    if (!v.members.includes(trackId)) continue
    for (const a of vcaAncestry(vcas, v.id)) if (!out.includes(a)) out.push(a)
  }
  return out
}

/** The tracks a VCA controls, directly or through its child VCAs (for spill). */
export function vcaTrackIds(vcas: readonly VcaGroup[], vcaId: string): string[] {
  const out = new Set<string>()
  for (const v of vcas) if (vcaAncestry(vcas, v.id).some((a) => a.id === vcaId)) for (const m of v.members) out.add(m)
  return [...out]
}

export interface VcaEffect {
  /** dB added to the track's fader by its VCAs (static part; automation is separate). */
  offsetDb: number
  mute: boolean
  solo: boolean
  /** VCAs whose level reaches this track (their volume lanes are summed into its lane). */
  gainFrom: string[]
}

/** What the VCAs do to one track now. */
export function vcaEffect(vcas: readonly VcaGroup[], trackId: string): VcaEffect {
  const e: VcaEffect = { offsetDb: 0, mute: false, solo: false, gainFrom: [] }
  for (const v of vcasOfTrack(vcas, trackId)) {
    if (attrOn(v, 'gain')) { e.offsetDb += v.gainDb; e.gainFrom.push(v.id) }
    if (attrOn(v, 'mute') && v.mute) e.mute = true
    if (attrOn(v, 'solo') && v.solo) e.solo = true
  }
  return e
}

const clampDb = (db: number): number => Math.min(MAX_GAIN_DB, Math.max(MIN_GAIN_DB, db))

/**
 * Sum of volume lanes (engine triples: sample, value, hold), evaluated the way the engine evaluates each lane
 * (`snapshotValueAt`): the result gives the exact sum at every whole sample. Breakpoints are the union of all lanes' points;
 * where one lane steps (end of a hold) while another ramps, a point one sample before the step keeps the ramp exact.
 * Values are clamped to the volume range. Null when there is nothing to sum or the result is over the per-lane cap.
 */
export function sumVolumeLanes(lanes: ReadonlyArray<readonly number[]>): number[] | null {
  const live = lanes.filter((l) => l.length >= 3 && l.length % 3 === 0)
  if (live.length === 0) return null
  const { min, max } = automationRange('volume')
  const at = new Set<number>()
  for (const l of live) {
    for (let i = 0; i < l.length; i += 3) {
      at.add(l[i])
      if (l[i + 2] === 1 && i + 3 < l.length && l[i + 3] - 1 > l[i]) at.add(l[i + 3] - 1)
    }
  }
  const xs = [...at].sort((a, b) => a - b)
  if (xs.length > SNAPSHOT_CAPS.pointsPerLane) return null
  const out: number[] = []
  for (let k = 0; k < xs.length; k++) {
    const x = xs[k]
    let v = 0
    let flat = true
    for (const l of live) {
      v += snapshotValueAt(l, x)
      if (flat && !laneFlatAfter(l, x)) flat = false
    }
    out.push(x, Math.min(max, Math.max(min, v)), flat ? 1 : 0)
  }
  return out
}

/** Whether a lane keeps one value from sample `x` up to its next breakpoint. */
function laneFlatAfter(l: readonly number[], x: number): boolean {
  const n = l.length / 3
  if (x < l[0] || x >= l[(n - 1) * 3]) return true
  let i = 0
  while (i + 1 < n && l[(i + 1) * 3] <= x) i++
  return l[i * 3 + 2] === 1 || l[i * 3 + 1] === l[(i + 1) * 3 + 1]
}

/** Engine-equivalent curve for compiled triples: absolute samples, linear or hold points. */
function curveFromTriples(id: string, target: string, pts: readonly number[]): AutomationCurve {
  const points: AutomationCurve['points'] = []
  for (let i = 0; i < pts.length; i += 3) points.push({ pos: pts[i], v: pts[i + 1], e: { k: pts[i + 2] === 1 ? 'hold' : 'linear' } })
  return { id, prop: 'volume', target, anchor: 'absolute', points }
}

/**
 * The section as the engine plays it: VCAs folded into their member tracks (see the module comment). Returns the same
 * object when the section has no `vcas` key. Musical VCA lanes need a usable tempo map; without one they are left out,
 * as the automation snapshot does for every musical lane.
 */
export function applyVcas(s: MusicSection): MusicSection {
  const raw = (s as Record<string, unknown>).vcas
  if (raw === undefined) return s
  const { vcas: _drop, ...rest } = s as MusicSection & { vcas?: unknown }
  const vcas = readVcas(s)
  if (vcas.length === 0) return rest as MusicSection
  const vcaIds = new Set(vcas.map((v) => v.id))
  const trackIds = new Set(s.tracks.map((t) => t.id))
  const curves = s.automation ?? []
  const vcaCurves = curves.filter((c) => c.prop === 'volume' && vcaIds.has(c.target) && !trackIds.has(c.target))
  let tempo: TempoMap | undefined
  if (vcaCurves.some((c) => c.anchor === 'musical')) {
    try { tempo = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate) } catch { tempo = undefined }
  }
  const compiled = (c: AutomationCurve): number[] | null => (c.anchor === 'musical' && !tempo ? null : c.points.length ? compileCurve(c, tempo) : null)
  const usedIds = new Set(curves.map((c) => c.id))
  let automation = curves.filter((c) => !vcaCurves.includes(c))
  const tracks = s.tracks.map((t) => {
    const e = vcaEffect(vcas, t.id)
    if (e.offsetDb === 0 && !e.mute && !e.solo && e.gainFrom.length === 0) return t
    const lanes = vcaCurves.filter((c) => e.gainFrom.includes(c.target)).map(compiled).filter((p): p is number[] => p !== null)
    if (lanes.length) {
      const own = automation.filter((c) => c.prop === 'volume' && c.target === t.id)
      const ownLanes = own.map(compiled).filter((p): p is number[] => p !== null)
      const sum = sumVolumeLanes([...ownLanes, ...lanes])
      if (sum) {
        let id = own[0]?.id ?? `${t.id}.vca`
        for (let n = 2; !own[0] && usedIds.has(id); n++) id = `${t.id}.vca${n}`
        usedIds.add(id)
        automation = [...automation.filter((c) => !own.includes(c)), curveFromTriples(id, t.id, sum)]
      }
    }
    return { ...t, gainDb: clampDb(t.gainDb + e.offsetDb), mute: t.mute || e.mute, solo: t.solo || e.solo }
  })
  const out: MusicSection = { ...(rest as MusicSection), tracks }
  if (s.automation !== undefined) out.automation = automation
  return out
}

// ---- commands (each one undo step) ---------------------------------------------------------------------------------

const setVcas = (vcas: VcaGroup[], label: string): MusicCommand => ({ op: 'setVcas', vcas, label })

/** New VCA controlling `members` (track ids). */
export function addVcaCommand(s: MusicSection, v: { id: string; name: string; members: readonly string[]; parent?: string | null }): MusicCommand {
  const vca: VcaGroup = { id: v.id, name: v.name, gainDb: 0, mute: false, solo: false, members: [...new Set(v.members)], ...(v.parent ? { parent: v.parent } : {}) }
  return setVcas([...readVcas(s), vca], 'Add VCA')
}

export type VcaPatch = Partial<Pick<VcaGroup, 'name' | 'gainDb' | 'mute' | 'solo' | 'members' | 'parent' | 'attrs' | 'color'>>

/** Changes one VCA (unknown keys of the entry are kept). `label` names the undo step. */
export function setVcaCommand(s: MusicSection, id: string, patch: VcaPatch, label = 'Change VCA'): MusicCommand {
  return setVcas(readVcas(s).map((v) => (v.id === id ? { ...v, ...patch } : v)), label)
}

/**
 * Removes a VCA. Its child VCAs move up to its parent; its volume lanes go with it (one undo step). Members keep their
 * own faders, so their level returns to the fader position.
 */
export function removeVcaCommand(s: MusicSection, id: string): MusicCommand {
  const all = readVcas(s)
  const gone = all.find((v) => v.id === id)
  const vcas = all.filter((v) => v.id !== id).map((v) => (v.parent === id ? { ...v, parent: gone?.parent ?? null } : v))
  const lanes = (s.automation ?? []).filter((c) => c.target === id)
  if (lanes.length === 0) return setVcas(vcas, 'Remove VCA')
  const commands: MusicCommand[] = [{ op: 'setVcas', vcas }]
  for (const c of lanes) for (const p of [...c.points].reverse()) commands.push({ op: 'automationRemovePoint', curveId: c.id, pos: p.pos })
  return { op: 'batch', label: 'Remove VCA', commands }
}

/** Puts tracks in (or takes them out of) a VCA. */
export function assignVcaCommand(s: MusicSection, id: string, trackIds: readonly string[], on: boolean): MusicCommand {
  const v = readVcas(s).find((x) => x.id === id)
  const members = v ? (on ? [...new Set([...v.members, ...trackIds])] : v.members.filter((m) => !trackIds.includes(m))) : []
  return setVcaCommand(s, id, { members }, on ? 'Assign to VCA' : 'Remove from VCA')
}

/**
 * "Fold to faders": writes the VCA's level into each member's own fader and sets the VCA back to 0 dB, in one undo step.
 * The mix does not change (members already reached their limit stay clamped at it, as they played). Refused (null) when
 * the VCA has no level to fold, or a member strip is locked (its fader cannot move, so the level would change).
 */
export function foldVcaCommand(s: MusicSection, id: string): MusicCommand | null {
  const vcas = readVcas(s)
  const v = vcas.find((x) => x.id === id)
  if (!v || v.gainDb === 0 || !attrOn(v, 'gain')) return null
  const members = vcaTrackIds(vcas, id)
  const tracks = s.tracks.filter((t) => members.includes(t.id))
  if (tracks.some((t) => t.locked === true)) return null
  return {
    op: 'batch',
    label: 'Fold VCA to faders',
    commands: [
      ...tracks.map((t) => ({ op: 'setTrack' as const, id: t.id, gainDb: clampDb(t.gainDb + v.gainDb) })),
      { op: 'setVcas', vcas: vcas.map((x) => (x.id === id ? { ...x, gainDb: 0 } : x)) }
    ]
  }
}
