/**
 * Universal modulation (EP-2): modulators (LFO, envelope, step sequence, MIDI source, audio follower) driving built-in and
 * plugin parameters, volume and pan. Stored as `MusicSection.modulators` (written only through the `setModulation` command,
 * one undo step per change; shape in `modulationModel.ts`).
 *
 * Combine rule (one rule for every parameter, in the parameter's normalised 0..1 range):
 *   value(t) = clamp(lo, hi, centre(t) + sum over modulators of depth * response(out(t)))
 *   - centre(t): the parameter's automation lane at t when it has one, else its own stored value (volume 0 dB, track pan,
 *     built-in parameter / dry-wet), else the assignment's `base` (plugin parameters, whose value lives in the plugin).
 *   - out(t): the modulator's output, 0..1 (unipolar) or -1..1 (bipolar); response = linear, exp (x^2) or log (sqrt x),
 *     sign kept. Several modulators on one parameter add. lo/hi: the tightest of the assignments' min/max.
 * So automation draws where the parameter sits and modulation moves around it; switching modulation off gives exactly the
 * automation back.
 *
 * Engine side: `applyModulation` is the only place the engine path reads modulators. Every source here is a pure function of
 * project time and project data (tempo map, MIDI clips), so it is folded into ordinary automation lanes on the control
 * plane, sampled densely and with a breakpoint on both sides of every jump, and the result is exact at every breakpoint
 * against the engine's own lane evaluation (`snapshotValueAt`). Live playback and export therefore play the same values,
 * and the audio thread gains no new work, lock or allocation. The audio follower needs the signal itself, so it is NOT
 * folded: `applyModulation` hands each playable follower assignment to the graph (`followers` on the folded section ->
 * `follow` on the graph track, protocol 33) and the engine follows the source's post-fader peak (see GraphFollow). A
 * follower moves a track's volume or pan and listens to a track that comes EARLIER in the mix (the engine renders it
 * first). When a target also has folded drivers, its lane is clamped first and the follower adds on top (clamped again).
 * Past the end of the song (+ a 2 s tail) the last value holds. Pure functions, no IO.
 */
import { INSERT_PARAMS, paramLogScaled, paramToNorm } from '../audioInserts'
import { arrangementEnd } from '../audioRender'
import { automationRange, type AutomationCurve, type AutomationParamRef } from './automation'
import { insertLaneState } from './automationInsert'
import type { PluginParamInfo } from './automationControl'
import { pluginLaneState } from './automationPlugin'
import { compileCurve, SNAPSHOT_CAPS, snapshotValueAt } from './automationSnapshot'
import type { MusicCommand, MusicSection } from './model'
import { readChain } from '../plugins/pluginState'
import { mixOrder } from './mixer'
import { MOD_CAPS, modTargetKey, modulationListProblem, type LfoShape, type ModAssignment, type ModCurve, type Modulator } from './modulationModel'
import { TempoMap, TICKS_PER_QUARTER } from './timebase'

export { MOD_CAPS, modulationListProblem, modTargetKey }
export type { ModAssignment, Modulator } from './modulationModel'

/** Points of one modulated lane / of all modulated lanes together (half the engine's total, the rest stays for automation). */
export const MOD_LANE_POINTS = 16384
export const MOD_TOTAL_POINTS = SNAPSHOT_CAPS.totalPoints / 2
/** Lane spacing bounds in samples (the engine moves built-in parameters on a 64-sample grid). */
export const MOD_MIN_STEP = 64
export const MOD_MAX_STEP = 4096
/** Lane points per LFO cycle at the finest spacing. */
export const MOD_POINTS_PER_CYCLE = 32
const TAIL_SEC = 2

export const MOD_NOTICE = {
  followerSourceGone: 'The track this follower listens to was removed. Choose another source track.',
  followerFolder: 'A folder has no sound of its own. Choose a track, bus or return to follow.',
  followerSelf: 'A follower cannot listen to the track it moves.',
  followerOrder: 'A follower can only listen to a track that plays before the one it moves. Move the source track above it, or follow a track that feeds it.',
  followerTarget: 'An audio follower can move volume, pan or a built-in effect. Plugin parameters are not followed yet.',
  followerChoice: 'An audio follower cannot move a switch or choice setting. Pick a parameter with a range.',
  noTempo: 'This modulator follows the tempo, and the tempo map cannot be read. It does not play.',
  targetGone: 'The parameter this modulator drives was removed. The assignment is kept but not played.',
  off: 'Switched off.',
  tooDense: 'Too much modulation for this song length: this target is not modulated. Remove a modulator or use slower ones.'
} as const

/** The section's modulators, validated (an unreadable list gives none: it is kept in the file, never rewritten here). */
export function readModulators(s: MusicSection): Modulator[] {
  const raw = (s as Record<string, unknown>).modulators
  if (raw === undefined || modulationListProblem(raw) !== null) return []
  return raw as Modulator[]
}

/** True when the section holds a modulator list this build cannot read (shown to the user; the data stays as it is). */
export function modulatorsUnreadable(s: MusicSection): boolean {
  const raw = (s as Record<string, unknown>).modulators
  return raw !== undefined && modulationListProblem(raw) !== null
}

// ---- sources -------------------------------------------------------------------------------------------------------

/** A prepared modulator: output at a whole project sample, and the samples where the output jumps or bends. */
export interface ModSource {
  out: (sample: number) => number
  /** Sorted fractional sample positions of jumps / kinks inside [0, end]. */
  edges: number[]
  /** Shortest smooth cycle in samples (sets the lane spacing); Infinity for piecewise-linear sources. */
  period: number
}

export interface ModContext { sr: number; tempo?: TempoMap; end: number; section: MusicSection }

/** Unipolar LFO wave at cycle fraction f (0..1). Sine starts at 0 at phase 0. */
export function lfoWave(shape: LfoShape, f: number): number {
  switch (shape) {
    case 'sine': return 0.5 - 0.5 * Math.cos(2 * Math.PI * f)
    case 'triangle': return f < 0.5 ? 2 * f : 2 - 2 * f
    case 'square': return f < 0.5 ? 1 : 0
    case 'sawUp': return f
    case 'sawDown': return 1 - f
  }
}

const frac = (x: number): number => x - Math.floor(x)
const beatsAt = (tempo: TempoMap, sample: number): number => tempo.samplesToTicks(sample) / TICKS_PER_QUARTER
const sampleOfBeat = (tempo: TempoMap, beat: number): number => tempo.ticksToSamplesExact(beat * TICKS_PER_QUARTER)

/** Shortest beat in samples (fastest tempo of the map). */
function shortestBeat(s: MusicSection, sr: number): number {
  const bpm = Math.max(1, ...s.tempoMap.map((e) => e.bpm))
  return (sr * 60) / bpm
}

/** Samples where a cycle counted in beats crosses `k * len + offset` (all k) inside [0, end]. */
function beatGrid(tempo: TempoMap, len: number, offset: number, end: number, cap: number): number[] {
  const out: number[] = []
  const last = beatsAt(tempo, end)
  for (let k = Math.ceil(-offset / len); k * len + offset <= last && out.length <= cap; k++) {
    const b = k * len + offset
    if (b >= 0) out.push(sampleOfBeat(tempo, b))
  }
  return out
}

function lfoSource(m: Modulator, c: ModContext, cap: number): ModSource | string {
  const shape = m.shape ?? 'sine'
  const ph = m.phase ?? 0
  const jumps = shape === 'square' ? [0, 0.5] : shape === 'sawUp' || shape === 'sawDown' ? [0] : shape === 'triangle' ? [0, 0.5] : []
  if (m.rateHz !== undefined) {
    const hz = m.rateHz
    const edges: number[] = []
    for (const j of jumps) {
      for (let k = Math.ceil(ph - j); ; k++) {
        const at = ((k + j - ph) / hz) * c.sr
        if (at > c.end || edges.length > cap) break
        if (at >= 0) edges.push(at)
      }
    }
    return { out: (x) => lfoWave(shape, frac((x / c.sr) * hz + ph)), edges: edges.sort((a, b) => a - b), period: c.sr / hz }
  }
  if (!c.tempo) return MOD_NOTICE.noTempo
  const tempo = c.tempo
  const len = m.rateBeats!
  const edges = jumps.flatMap((j) => beatGrid(tempo, len, (j - ph) * len, c.end, cap)).sort((a, b) => a - b)
  return { out: (x) => lfoWave(shape, frac(beatsAt(tempo, x) / len + ph)), edges, period: len * shortestBeat(c.section, c.sr) }
}

function stepSource(m: Modulator, c: ModContext, cap: number): ModSource | string {
  if (!c.tempo) return MOD_NOTICE.noTempo
  const tempo = c.tempo
  const steps = m.steps!
  const len = m.stepBeats!
  return {
    out: (x) => steps[Math.floor(beatsAt(tempo, x) / len + 1e-9) % steps.length],
    edges: beatGrid(tempo, len, 0, c.end, cap),
    period: Infinity
  }
}

/** Gate events (sample, on) of an envelope, sorted; an on while open retriggers. */
function envelopeGates(m: Modulator, c: ModContext, cap: number): Array<{ at: number; on: boolean }> | string {
  const t = m.trigger!
  const ev: Array<{ at: number; on: boolean }> = []
  if (t.everyBeats !== undefined) {
    if (!c.tempo) return MOD_NOTICE.noTempo
    const tempo = c.tempo
    for (const b of beatGrid(tempo, t.everyBeats, 0, c.end, cap)) {
      const beat = beatsAt(tempo, b)
      ev.push({ at: b, on: true }, { at: sampleOfBeat(tempo, beat + t.everyBeats / 2), on: false })
    }
  } else {
    if (!c.tempo) return MOD_NOTICE.noTempo
    const tempo = c.tempo
    for (const clip of c.section.midi?.clips ?? []) {
      if (clip.trackId !== t.track) continue
      for (const n of clip.notes) {
        ev.push({ at: tempo.ticksToSamplesExact(clip.startTick + n.tick), on: true })
        ev.push({ at: tempo.ticksToSamplesExact(clip.startTick + n.tick + n.duration), on: false })
        if (ev.length > cap * 2) break
      }
    }
  }
  // offs sort before ons at the same instant (a new note right after an old one retriggers)
  return ev.sort((a, b) => a.at - b.at || Number(a.on) - Number(b.on))
}

/**
 * ADSR envelope, linear segments, retriggered from its current level (no jump unless a time is 0). The gate is open while
 * any trigger note is held.
 */
function envelopeSource(m: Modulator, c: ModContext, cap: number): ModSource | string {
  const gates = envelopeGates(m, c, cap)
  if (typeof gates === 'string') return gates
  const sr = c.sr
  const A = (m.attackSec ?? 0.01) * sr
  const D = (m.decaySec ?? 0.2) * sr
  const S = m.sustain ?? 0.7
  const R = (m.releaseSec ?? 0.3) * sr
  // level after `dt` samples of an open gate that opened at level l0
  const openLevel = (l0: number, dt: number): number => {
    const ta = A * (1 - l0)
    if (dt < ta) return l0 + dt / A
    const td = dt - ta
    if (td < D) return 1 - (1 - S) * (td / D)
    return S
  }
  // release falls at full scale per R samples, so it reaches 0 after R * l1
  const closedLevel = (l1: number, dt: number): number => (R <= 0 ? 0 : Math.max(0, l1 - dt / R))
  // walk the gates once: the level at each state change and the kinks (end of attack, decay, release)
  const starts: number[] = []
  const levels: number[] = []
  const open: boolean[] = []
  const edges: number[] = []
  let held = 0
  let level = 0
  let since = 0
  let isOpen = false
  const levelAt = (x: number): number => (isOpen ? openLevel(level, x - since) : closedLevel(level, x - since))
  for (const g of gates) {
    const nowLevel = levelAt(g.at)
    const wasOpen: boolean = isOpen
    held = Math.max(0, held + (g.on ? 1 : -1))
    const willOpen = held > 0
    if (g.on || wasOpen !== willOpen) {
      level = nowLevel
      since = g.at
      isOpen = willOpen
      starts.push(g.at)
      levels.push(level)
      open.push(isOpen)
      edges.push(g.at)
      if (isOpen) { const ta = A * (1 - level); edges.push(g.at + ta, g.at + ta + D) } else edges.push(g.at + R * level)
    }
  }
  const out = (x: number): number => {
    let lo = -1
    let hi = starts.length
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (starts[mid] <= x) lo = mid; else hi = mid }
    if (lo < 0) return 0
    return open[lo] ? openLevel(levels[lo], x - starts[lo]) : closedLevel(levels[lo], x - starts[lo])
  }
  return { out, edges: edges.filter((e) => e >= 0 && e <= c.end).sort((a, b) => a - b), period: Infinity }
}

/** Held value of a MIDI signal from the source track's clips (last event wins; before the first event 0). */
function midiSource(m: Modulator, c: ModContext, cap: number): ModSource | string {
  if (!c.tempo) return MOD_NOTICE.noTempo
  const tempo = c.tempo
  const src = m.source!
  const ch = (x: number): boolean => src.channel === undefined || src.channel === x
  const ev: Array<{ at: number; v: number }> = []
  for (const clip of c.section.midi?.clips ?? []) {
    if (clip.trackId !== src.track) continue
    const at = (tick: number): number => tempo.ticksToSamplesExact(clip.startTick + tick)
    if (src.signal === 'velocity') {
      for (const n of clip.notes) if (ch(n.channel)) ev.push({ at: at(n.tick), v: n.velocity / 127 })
    } else {
      for (const e of clip.events) {
        if (e.type !== src.signal || !ch(e.channel) || e.tick > clip.lengthTicks) continue
        if (src.signal === 'cc' && e.number !== src.number) continue
        if (src.signal === 'polyPressure' && src.number !== undefined && e.number !== src.number) continue
        ev.push({ at: at(e.tick), v: (e.value ?? 0) / (src.signal === 'pitchBend' ? 16383 : 127) })
      }
    }
    if (ev.length > cap) break
  }
  ev.sort((a, b) => a.at - b.at)
  const ats = ev.map((e) => e.at)
  const out = (x: number): number => {
    let lo = -1
    let hi = ev.length
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (ats[mid] <= x) lo = mid; else hi = mid }
    return lo < 0 ? (src.signal === 'pitchBend' ? 0.5 : 0) : ev[lo].v
  }
  return { out, edges: ats.filter((e) => e >= 0 && e <= c.end), period: Infinity }
}

/** The modulator's unipolar source, or why it does not play. Output is mapped to -1..1 for bipolar modulators. */
export function prepareModulator(m: Modulator, c: ModContext, cap = MOD_LANE_POINTS): ModSource | string {
  if (m.enabled === false) return MOD_NOTICE.off
  let s: ModSource | string
  switch (m.kind) {
    case 'lfo': s = lfoSource(m, c, cap); break
    case 'step': s = stepSource(m, c, cap); break
    case 'envelope': s = envelopeSource(m, c, cap); break
    case 'midi': s = midiSource(m, c, cap); break
    default: return MOD_NOTICE.followerTarget // the engine plays followers (applyModulation never folds one)
  }
  if (typeof s === 'string' || !m.bipolar) return s
  const uni = s.out
  return { ...s, out: (x) => 2 * uni(x) - 1 }
}

/** Response curve applied to a modulator output (-1..1), sign kept. */
export function modResponse(curve: ModCurve | undefined, x: number): number {
  const a = Math.abs(x)
  const y = curve === 'exp' ? a * a : curve === 'log' ? Math.sqrt(a) : a
  return x < 0 ? -y : y
}

// ---- targets -------------------------------------------------------------------------------------------------------

const PROP_RANGE = { volume: automationRange('volume'), pan: automationRange('pan') }
/** Normalised 0..1 -> lane units (volume dB, pan -1..1; effect lanes are 0..1 already). */
function fromNorm(prop: ModAssignment['prop'], n: number): number {
  if (prop === 'volume' || prop === 'pan') { const r = PROP_RANGE[prop]; return r.min + (r.max - r.min) * n }
  return n
}
function toNorm(prop: ModAssignment['prop'], v: number): number {
  if (prop === 'volume' || prop === 'pan') { const r = PROP_RANGE[prop]; return (v - r.min) / (r.max - r.min) }
  return v
}

/** The automation curve shape an assignment's target has (for lookups and the lane we write). */
function asCurve(a: ModAssignment, id: string): AutomationCurve {
  const param: AutomationParamRef | undefined = a.param ? { slot: a.param.slot, ...(a.param.id !== undefined ? { id: a.param.id } : {}), ...(a.param.key !== undefined ? { key: a.param.key } : {}) } : undefined
  return { id, prop: a.prop, target: a.track, anchor: 'absolute', points: [], ...(param ? { param } : {}) }
}

const sameTarget = (c: AutomationCurve, a: ModAssignment): boolean =>
  c.prop === a.prop && c.target === a.track && (c.param?.slot ?? '') === (a.param?.slot ?? '') && c.param?.id === a.param?.id && c.param?.key === a.param?.key

export interface TargetState {
  applied: boolean
  notice: string | null
  /** The parameter's own value, normalised, when no lane exists (null: use the assignment's base). */
  own: number | null
  /** Lane points should hold (choice or log-scaled built-in parameters: the engine re-tessellates linear segments there). */
  hold: boolean
}

/** Whether an assignment's parameter exists and can play, and its own stored value. */
export function targetState(s: MusicSection, a: ModAssignment): TargetState {
  const gone = { applied: false, notice: MOD_NOTICE.targetGone, own: null, hold: false }
  const track = a.track === 'master' ? null : s.tracks.find((t) => t.id === a.track)
  if (a.track !== 'master' && !track) return gone
  if (a.prop === 'volume') return { applied: true, notice: null, own: toNorm('volume', 0), hold: false }
  if (a.prop === 'pan') return { applied: true, notice: null, own: toNorm('pan', track?.pan ?? 0), hold: false }
  const c = asCurve(a, 'probe')
  if (a.prop === 'insertParam' || a.prop === 'insertMix') {
    const st = insertLaneState(s, c)
    if (!st.applied || !st.insert) return gone
    if (a.prop === 'insertMix') return { applied: true, notice: null, own: Math.min(1, Math.max(0, st.insert.mix)), hold: false }
    const spec = st.spec ?? INSERT_PARAMS[st.insert.type][st.index]
    const v = st.insert.params[st.index] ?? spec.def
    return { applied: true, notice: null, own: paramToNorm(spec, v), hold: !!spec.steps || paramLogScaled(spec) }
  }
  const st = pluginLaneState(s, c)
  if (!st.applied) return { ...gone, notice: st.notice ?? MOD_NOTICE.targetGone }
  // a plugin's dry/wet is stored on its slot; its parameters live inside the plugin (the assignment's base stands in)
  const mix = st.slot?.mix
  return { applied: true, notice: null, own: a.prop === 'pluginMix' && typeof mix === 'number' && Number.isFinite(mix) ? Math.min(1, Math.max(0, mix)) : null, hold: false }
}

// ---- folding into automation ---------------------------------------------------------------------------------------

interface Driver { a: ModAssignment; src: ModSource }

/** End of the baked range: the song (clips, comps, MIDI), the loop and every automation point, plus a tail. */
export function modulationEnd(s: MusicSection, tempo?: TempoMap): number {
  let end = arrangementEnd(s)
  if (s.loop) end = Math.max(end, s.loop.end)
  for (const c of s.automation ?? []) {
    const p = c.points[c.points.length - 1]
    if (!p) continue
    end = Math.max(end, c.anchor === 'absolute' ? p.pos : tempo ? tempo.ticksToSamples(p.pos) : 0)
  }
  return end > 0 ? Math.ceil(end + TAIL_SEC * s.sampleRate) : 0
}

const roundStep = (x: number): number => Math.min(MOD_MAX_STEP, Math.max(MOD_MIN_STEP, Math.ceil(x / MOD_MIN_STEP) * MOD_MIN_STEP))

/** Lane sample positions: a regular grid, the centre lane's breakpoints, and both sides of every source jump. */
function laneGrid(end: number, step: number, base: readonly number[] | null, drivers: readonly Driver[]): number[] {
  const at = new Set<number>()
  for (let x = 0; x < end; x += step) at.add(x)
  at.add(end)
  if (base) {
    for (let i = 0; i < base.length; i += 3) {
      if (base[i] > end) break
      at.add(base[i])
      // a hold that ends while modulation ramps: keep the step exact
      if (base[i + 2] === 1 && i + 3 < base.length && base[i + 3] - 1 > base[i]) at.add(Math.min(end, base[i + 3] - 1))
    }
  }
  for (const d of drivers) {
    // the last whole sample before the jump and the first one on or after it (a jump exactly on a sample belongs to it)
    // (an edge within rounding error of a whole sample gets both readings, so float error never leaves a jump unpinned)
    const pin = (c: number): void => {
      if (c - 1 >= 0 && c - 1 <= end) at.add(c - 1)
      if (c >= 0 && c <= end) at.add(c)
    }
    for (const e of d.src.edges) {
      pin(Math.ceil(e))
      const r = Math.round(e)
      if (Math.abs(e - r) < 1e-6) { pin(r); pin(r + 1) }
    }
  }
  return [...at].sort((x, y) => x - y)
}

/** Modulated value (lane units) of one target at sample x: centre from the lane (engine-equivalent) or own value, plus the drivers. */
export function modulatedValueAt(x: number, drivers: readonly Driver[], base: readonly number[] | null, own: number | null): number {
  const a0 = drivers[0].a
  const centre = base ? toNorm(a0.prop, snapshotValueAt(base, x)) : own ?? a0.base ?? 0.5
  let sum = 0
  let lo = 0
  let hi = 1
  for (const d of drivers) {
    sum += d.a.depth * modResponse(d.a.curve, d.src.out(x))
    lo = Math.max(lo, d.a.min ?? 0)
    hi = Math.min(hi, d.a.max ?? 1)
  }
  if (hi < lo) hi = lo
  return fromNorm(a0.prop, Math.min(hi, Math.max(lo, centre + sum)))
}

export interface ModulationReport {
  /** Modulator id -> why it does not play (absent: plays). */
  modulators: Record<string, string>
  /** `${modulatorId}\u0000${modTargetKey}` -> why that assignment does not play. */
  assignments: Record<string, string>
  /** Lanes written and their total points. */
  lanes: number
  points: number
}

/**
 * The section as the engine plays it: modulators folded into automation lanes (see the module comment), the `modulators` key
 * dropped. Returns the same object when the section has no `modulators` key. Run after `applyVcas` (a track's volume lane
 * then already holds its VCA lanes, and modulation adds on top). The result applied again is unchanged.
 */
export function applyModulation(s: MusicSection, report?: ModulationReport): MusicSection {
  const raw = (s as Record<string, unknown>).modulators
  if (raw === undefined) return s
  const { modulators: _drop, ...without } = s as MusicSection & { modulators?: unknown }
  const mods = readModulators(s)
  if (mods.length === 0) return without as MusicSection
  // audio followers go to the engine; their lo / hi are finished once the folded drivers are known (below)
  const followers = engineFollowers(s, mods, report)
  const withFollowers = (x: MusicSection, groups?: Map<string, { drivers: Driver[] }>): MusicSection => {
    if (followers.length === 0) return x
    const out = followers.map(({ key, f }) => {
      let { lo, hi } = f
      for (const d of groups?.get(key)?.drivers ?? []) { lo = Math.max(lo, d.a.min ?? 0); hi = Math.min(hi, d.a.max ?? 1) }
      for (const o of followers) if (o.key === key) { lo = Math.max(lo, o.f.lo); hi = Math.min(hi, o.f.hi) }
      return { ...f, lo, hi: Math.max(lo, hi) }
    })
    return { ...x, followers: out } as MusicSection
  }
  const rest = without as MusicSection
  let tempo: TempoMap | undefined
  try { tempo = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate) } catch { tempo = undefined }
  const end = modulationEnd(s, tempo)
  if (end <= 0) return withFollowers(rest)
  const ctx: ModContext = { sr: s.sampleRate, tempo, end, section: s }

  // group the playing assignments by target
  const groups = new Map<string, { drivers: Driver[]; st: TargetState }>()
  for (const m of mods) {
    if (m.kind === 'follower') continue // engineFollowers above
    const src = prepareModulator(m, ctx)
    if (typeof src === 'string') { if (report) report.modulators[m.id] = src; continue }
    for (const a of m.targets) {
      const key = modTargetKey(a)
      let g = groups.get(key)
      if (!g) {
        const st = targetState(s, a)
        if (!st.applied) { if (report) report.assignments[`${m.id}\u0000${key}`] = st.notice ?? MOD_NOTICE.targetGone; continue }
        g = { drivers: [], st }
        groups.set(key, g)
      }
      g.drivers.push({ a, src })
    }
  }
  if (groups.size === 0) return withFollowers(rest)

  const curves = s.automation ?? []
  const usedIds = new Set(curves.map((c) => c.id))
  const replaced = new Set<AutomationCurve>()
  const written: AutomationCurve[] = []
  const plans = [...groups.entries()].map(([key, g]) => {
    const own = curves.filter((c) => sameTarget(c, g.drivers[0].a))
    const baseCurve = own.find((c) => c.points.length > 0 && (c.anchor === 'absolute' || tempo)) ?? null
    const base = baseCurve ? compileCurve(baseCurve, tempo) : null
    const period = Math.min(...g.drivers.map((d) => d.src.period))
    // long songs: the regular grid takes at most 3/4 of the lane's points (the rest for jumps and the centre lane)
    const fit = Math.ceil(end / ((MOD_LANE_POINTS * 3) / 4) / MOD_MIN_STEP) * MOD_MIN_STEP
    // held lanes (log / choice built-in parameters) are a staircase, not a polyline: 4x finer for the same error
    const perCycle = MOD_POINTS_PER_CYCLE * (g.st.hold ? 4 : 1)
    const step = Math.max(fit, roundStep(Number.isFinite(period) ? period / perCycle : MOD_MAX_STEP / 4))
    return { key, g, own, baseCurve, base, step }
  })
  // coarsen every lane together until the modulation fits its share of the engine's points
  let grids = plans.map((p) => laneGrid(end, p.step, p.base, p.g.drivers))
  for (let round = 0; round < 8 && grids.reduce((n, x) => n + x.length, 0) > MOD_TOTAL_POINTS; round++) {
    for (const p of plans) p.step = Math.min(MOD_MAX_STEP * 64, p.step * 2)
    grids = plans.map((p) => laneGrid(end, p.step, p.base, p.g.drivers))
  }
  let total = 0
  plans.forEach((p, i) => {
    const xs = grids[i]
    if (xs.length > MOD_LANE_POINTS || total + xs.length > MOD_TOTAL_POINTS) {
      if (report) for (const d of p.g.drivers) report.assignments[`${idOf(mods, d)}\u0000${p.key}`] = MOD_NOTICE.tooDense
      return
    }
    total += xs.length
    const k = p.g.st.hold ? 'hold' : 'linear'
    const points = xs.map((x) => ({ pos: x, v: modulatedValueAt(x, p.g.drivers, p.base, p.g.st.own), e: { k } as AutomationCurve['points'][number]['e'] }))
    let id = p.baseCurve?.id ?? `${p.g.drivers[0].a.track}.mod`
    for (let n = 2; !p.baseCurve && usedIds.has(id); n++) id = `${p.g.drivers[0].a.track}.mod${n}`
    usedIds.add(id)
    for (const c of p.own) replaced.add(c)
    written.push({ ...asCurve(p.g.drivers[0].a, id), points })
  })
  if (report) { report.lanes = written.length; report.points = total }
  const out: MusicSection = { ...(rest as MusicSection), automation: [...curves.filter((c) => !replaced.has(c)), ...written] }
  return withFollowers(out, groups)
}

/**
 * An audio follower assignment the engine plays: `source` is a track id, `target` a track id or `master`, times in seconds,
 * depth / lo / hi in the target's normalised 0..1 range (volume -60..24 dB, pan -1..1, dry/wet 0..1, a built-in parameter
 * over min..max, log-scaled when `log`). Insert targets carry the chain position `pos` (and `param`, the parameter index).
 * Engine-only: set on the folded section by `applyModulation` as `followers`, read by `sectionToGraph`, never stored.
 */
export interface EngineFollower {
  source: string
  target: string
  prop: 'volume' | 'pan' | 'insertMix' | 'insertParam'
  pos?: number
  param?: number
  min?: number
  max?: number
  log?: boolean
  attackSec: number
  releaseSec: number
  bipolar: boolean
  depth: number
  curve: ModCurve
  lo: number
  hi: number
}
/** The followers `applyModulation` left on a folded section (none: empty). */
export const sectionFollowers = (s: MusicSection): readonly EngineFollower[] => ((s as { followers?: EngineFollower[] }).followers ?? [])

/**
 * Source -> target track pairs of the enabled audio followers whose source exists (`to` = a track id or `master`). For a stem
 * render (stemsKey.ts): a source outside the stem is kept key-only so the follower moves its target as in the full mix.
 * Unplayable assignments (later source, removed target) are included; keeping their source adds nothing to the stem file.
 */
export function followerEdges(s: MusicSection): Array<{ from: string; to: string }> {
  if ((s as Record<string, unknown>).modulators === undefined) return []
  const out: Array<{ from: string; to: string }> = []
  for (const m of readModulators(s)) {
    if (m.kind !== 'follower' || m.enabled === false || followerSourceProblem(s, m)) continue
    for (const a of m.targets) if (a.track !== m.source!.track) out.push({ from: m.source!.track, to: a.track })
  }
  return out
}

/**
 * Whether an audio follower can move this target kind: volume (a track or the master), a track's pan, a built-in effect's
 * dry/wet or a ranged built-in parameter (not a choice / switch). Plugin parameters are not followed (their parameter queue
 * timing is a separate design). The dialog offers only these; `engineFollowers` gives the others a notice.
 */
export function followerCanTarget(s: MusicSection, a: Pick<ModAssignment, 'track' | 'prop' | 'param'>, source?: string): boolean {
  if (a.prop === 'pluginParam' || a.prop === 'pluginMix') return false
  // with a known source track: the same "plays before" rule `engineFollowers` applies (the master always plays last)
  if (source !== undefined && s.tracks.some((t) => t.id === source)) {
    if (a.track === source) return false
    if (a.track !== 'master') {
      const order = new Map(mixOrder(s).map((id, i) => [id, i]))
      if ((order.get(source) ?? Infinity) >= (order.get(a.track) ?? -1)) return false
    }
  }
  if (a.prop === 'pan') return a.track !== 'master'
  if (a.prop !== 'insertParam') return true
  const spec = insertLaneState(s, asCurve({ ...a, depth: 0 } as ModAssignment, 'probe')).spec
  return !!spec && !(spec.steps && spec.steps.length > 0) && spec.max > spec.min
}

/** Why a follower modulator cannot listen to its source (null: it can). */
function followerSourceProblem(s: MusicSection, m: Modulator): string | null {
  const t = s.tracks.find((x) => x.id === m.source?.track)
  if (!t) return MOD_NOTICE.followerSourceGone
  return t.type === 'folder' ? MOD_NOTICE.followerFolder : null
}

/** The playable follower assignments (keyed by target), with a notice in `report` for each one that does not play. */
function engineFollowers(s: MusicSection, mods: readonly Modulator[], report?: ModulationReport): Array<{ key: string; f: EngineFollower }> {
  const out: Array<{ key: string; f: EngineFollower }> = []
  let order: Map<string, number> | null = null
  for (const m of mods) {
    if (m.kind !== 'follower') continue
    if (m.enabled === false) { if (report) report.modulators[m.id] = MOD_NOTICE.off; continue }
    const why = followerSourceProblem(s, m)
    if (why) { if (report) report.modulators[m.id] = why; continue }
    const source = m.source!.track
    order ??= new Map(mixOrder(s).map((id, i) => [id, i]))
    for (const a of m.targets) {
      const key = modTargetKey(a)
      const note = (n: string): void => { if (report) report.assignments[`${m.id}\u0000${key}`] = n }
      if (a.prop === 'pluginParam' || a.prop === 'pluginMix' || (a.prop === 'pan' && a.track === 'master')) { note(MOD_NOTICE.followerTarget); continue }
      const st = targetState(s, a)
      if (!st.applied) { note(st.notice ?? MOD_NOTICE.targetGone); continue }
      if (a.track === source) { note(MOD_NOTICE.followerSelf); continue }
      // every track plays before the master
      if (a.track !== 'master' && (order.get(source) ?? Infinity) >= (order.get(a.track) ?? -1)) { note(MOD_NOTICE.followerOrder); continue }
      let where: Pick<EngineFollower, 'pos' | 'param' | 'min' | 'max' | 'log'> = {}
      if (a.prop === 'insertMix' || a.prop === 'insertParam') {
        const ls = insertLaneState(s, asCurve(a, 'probe'))
        if (a.prop === 'insertMix') where = { pos: ls.pos }
        else {
          const spec = ls.spec
          // a choice parameter has steps, not a range a level can move along
          if (!spec || (spec.steps && spec.steps.length > 0) || !(spec.max > spec.min)) { note(MOD_NOTICE.followerChoice); continue }
          where = { pos: ls.pos, param: ls.index, min: spec.min, max: spec.max, log: paramLogScaled(spec) }
        }
      }
      out.push({ key, f: { source, target: a.track, prop: a.prop, ...where, attackSec: m.attackSec ?? 0.01, releaseSec: m.releaseSec ?? 0.2, bipolar: m.bipolar, depth: a.depth, curve: a.curve ?? 'linear', lo: a.min ?? 0, hi: a.max ?? 1 } })
    }
  }
  return out
}

function idOf(mods: readonly Modulator[], d: Driver): string {
  return mods.find((m) => m.targets.includes(d.a))?.id ?? '?'
}

/** What plays and what does not, for the UI (no lanes are built for the answer beyond what `applyModulation` does). */
export function modulationReport(s: MusicSection): ModulationReport {
  const r: ModulationReport = { modulators: {}, assignments: {}, lanes: 0, points: 0 }
  applyModulation(s, r)
  for (const m of readModulators(s)) {
    if (r.modulators[m.id] !== undefined) continue
    for (const a of m.targets) {
      const st = targetState(s, a)
      if (!st.applied) r.assignments[`${m.id}\u0000${modTargetKey(a)}`] = st.notice ?? MOD_NOTICE.targetGone
    }
  }
  return r
}

// ---- arrangement overlay -------------------------------------------------------------------------------------------

/** What an automation lane plays once modulation is applied (read-only; the lane itself is unchanged). */
export interface ModOverlay {
  /** Names of the modulators that move this lane's parameter and play, in list order. */
  names: string[]
  /** The modulated lane exactly as `applyModulation` writes it for the engine (absolute samples, lane units). */
  curve: AutomationCurve
}

/**
 * Automation lane id -> the modulated curve that plays instead of it, from the same `applyModulation` fold the engine is
 * given. Lanes whose parameter is not modulated (or whose modulators are off, gone or over budget) have no entry.
 */
export function modulationOverlays(s: MusicSection): Map<string, ModOverlay> {
  const out = new Map<string, ModOverlay>()
  const lanes = s.automation ?? []
  if ((s as Record<string, unknown>).modulators === undefined || lanes.length === 0) return out
  const report: ModulationReport = { modulators: {}, assignments: {}, lanes: 0, points: 0 }
  const folded = applyModulation(s, report).automation ?? []
  const mods = readModulators(s)
  for (const c of lanes) {
    const f = folded.find((x) => x.id === c.id)
    // an untouched lane keeps its object; a modulated one is rewritten under the same id
    if (!f || f === c) continue
    const names = mods.filter((m) => report.modulators[m.id] === undefined && m.targets.some((a) => sameTarget(c, a) && report.assignments[`${m.id}\u0000${modTargetKey(a)}`] === undefined)).map((m) => m.name)
    if (names.length > 0) out.set(c.id, { names, curve: f })
  }
  return out
}

/** "Modulated by A", "Modulated by A and B", "Modulated by A, B and 2 more" (the chip on a modulated lane). */
export function modulatedByText(names: readonly string[]): string {
  if (names.length <= 1) return `Modulated by ${names[0] ?? ''}`.trim()
  if (names.length === 2) return `Modulated by ${names[0]} and ${names[1]}`
  if (names.length === 3) return `Modulated by ${names[0]}, ${names[1]} and ${names[2]}`
  return `Modulated by ${names[0]}, ${names[1]} and ${names.length - 2} more`
}

// ---- picking targets -----------------------------------------------------------------------------------------------

export interface ModTargetOption {
  key: string
  /** "<Track> · Volume", "<Track> · <effect> · <parameter>", "<Track> · <plugin> · Dry/wet". */
  label: string
  target: Pick<ModAssignment, 'track' | 'prop' | 'param'>
}

/**
 * A hosted plugin slot's parameters, as the slot's "Automate <parameter>" menu lists them (`automateSlotEntries`).
 * `track` = `master` or a music track id. Undefined / empty: the list is not known (the plugin is not loaded or not hosted).
 */
export type PluginParamLookup = (track: string, slot: string) => readonly PluginParamInfo[] | undefined

/**
 * A built-in effect type id ("highpass") -> the name the effect editor and strip show ("High pass"). The names live with the
 * editors in the renderer; without a lookup (or for an unknown type) the label falls back to the type id.
 */
export type EffectNameLookup = (type: string) => string | undefined

/** Most plugin parameters listed per slot (a plugin with thousands of parameters would bury every other choice). */
export const MOD_PLUGIN_PARAMS_LISTED = 512

/**
 * The parameters a modulator can be assigned to now: every track's volume and pan, the master volume, every built-in
 * insert's automatable parameters and dry/wet, every hosted plugin slot's dry/wet, and each slot's plugin parameters by
 * name. Plugin parameters come from `pluginParams` (the same list the slot's Automate menu uses); a parameter that already
 * has an automation lane or a modulation assignment on that slot is listed too (by name when the list knows it, else
 * "Parameter <id>"), so an assigned target always keeps its row.
 */
export function modTargetOptions(s: MusicSection, pluginParams?: PluginParamLookup, effectName?: EffectNameLookup): ModTargetOption[] {
  const out: ModTargetOption[] = []
  const fx = (type: string): string => effectName?.(type) || type
  const add = (label: string, target: ModTargetOption['target']): void => { out.push({ key: modTargetKey({ ...target, depth: 0 }), label, target }) }
  // parameter ids the project already refers to, per `${owner}\u0000${slot}` (lanes and modulation assignments)
  const known = new Map<string, Set<number>>()
  const note = (owner: string, slot: string | undefined, id: number | undefined): void => {
    if (slot === undefined || id === undefined) return
    const k = `${owner}\u0000${slot}`
    const set = known.get(k) ?? new Set<number>()
    set.add(id)
    known.set(k, set)
  }
  for (const c of s.automation ?? []) if (c.prop === 'pluginParam') note(c.target, c.param?.slot, c.param?.id)
  for (const m of readModulators(s)) for (const a of m.targets) if (a.prop === 'pluginParam') note(a.track, a.param?.slot, a.param?.id)
  const chain = (owner: string, name: string, inserts: readonly { id: string; type: string }[] | undefined, slotsRaw: unknown): void => {
    for (const ins of inserts ?? []) {
      const specs = (INSERT_PARAMS as Record<string, ReadonlyArray<{ key: string; label: string; steps?: readonly number[]; automatable?: boolean }>>)[ins.type] ?? []
      for (const sp of specs) if (sp.automatable === true || (sp.automatable === undefined && !sp.steps)) add(`${name} · ${fx(ins.type)} · ${sp.label}`, { track: owner, prop: 'insertParam', param: { slot: ins.id, key: sp.key } })
      add(`${name} · ${fx(ins.type)} · Dry/wet`, { track: owner, prop: 'insertMix', param: { slot: ins.id } })
    }
    const slots = readChain(slotsRaw)
    if (slots.status !== 'ok') return
    for (const r of slots.slots) {
      if (r.status !== 'ok') continue
      const plugin = r.slot.plugin.name || 'Plugin'
      add(`${name} · ${plugin} · Dry/wet`, { track: owner, prop: 'pluginMix', param: { slot: r.slot.id } })
      const listed = new Map<number, string>()
      for (const p of pluginParams?.(owner, r.slot.id) ?? []) {
        if (listed.size >= MOD_PLUGIN_PARAMS_LISTED) break
        if (Number.isInteger(p.id) && p.id >= 0 && p.id <= 0xffffffff && !listed.has(p.id)) listed.set(p.id, p.name.trim())
      }
      for (const id of known.get(`${owner}\u0000${r.slot.id}`) ?? []) if (!listed.has(id)) listed.set(id, '')
      for (const [id, pname] of listed) add(`${name} · ${plugin} · ${pname || `Parameter ${id}`}`, { track: owner, prop: 'pluginParam', param: { slot: r.slot.id, id } })
    }
  }
  for (const t of s.tracks) {
    if (t.type === 'folder') continue
    add(`${t.name} · Volume`, { track: t.id, prop: 'volume' })
    add(`${t.name} · Pan`, { track: t.id, prop: 'pan' })
    chain(t.id, t.name, t.inserts, (t as Record<string, unknown>).pluginSlots)
  }
  add('Master · Volume', { track: 'master', prop: 'volume' })
  chain('master', 'Master', s.master.inserts, (s.master as Record<string, unknown>).pluginSlots)
  return out
}

/** A short name for an assignment's parameter (its option label, or a "removed" text when the parameter is gone). */
export function modTargetLabel(s: MusicSection, a: ModAssignment, pluginParams?: PluginParamLookup, effectName?: EffectNameLookup): string {
  return modTargetOptions(s, pluginParams, effectName).find((o) => o.key === modTargetKey(a))?.label ?? REMOVED_TARGET[a.prop]
}
/** Plain-language names for a target that no longer exists (users never see the internal prop ids). */
const REMOVED_TARGET: Record<ModAssignment['prop'], string> = {
  volume: 'Removed track volume', pan: 'Removed track pan', insertParam: 'Removed effect parameter', insertMix: 'Removed effect dry/wet',
  pluginParam: 'Removed plugin parameter', pluginMix: 'Removed plugin dry/wet'
}

// ---- commands (each one undo step) ---------------------------------------------------------------------------------

const setModulation = (modulators: Modulator[], label: string): MusicCommand => ({ op: 'setModulation', modulators, label })

/** Default new modulator of a kind (sync LFO 1 bar sine; envelope every beat; 8-step sequence of 1/8 notes). */
export function newModulator(id: string, kind: Modulator['kind'], name: string): Modulator {
  const base = { id, name, kind, bipolar: kind === 'lfo', targets: [] as ModAssignment[] }
  switch (kind) {
    case 'lfo': return { ...base, shape: 'sine', rateBeats: 4, phase: 0 }
    case 'step': return { ...base, steps: [1, 0.25, 0.75, 0.25, 1, 0.5, 0.75, 0], stepBeats: 0.5 }
    case 'envelope': return { ...base, attackSec: 0.01, decaySec: 0.2, sustain: 0.6, releaseSec: 0.3, trigger: { everyBeats: 1 } }
    case 'midi': return { ...base, source: { track: '', signal: 'velocity' } }
    case 'follower': return { ...base, attackSec: 0.01, releaseSec: 0.2, source: { track: '' } }
  }
}

export function addModulatorCommand(s: MusicSection, m: Modulator): MusicCommand {
  return setModulation([...readModulators(s), m], 'Add modulator')
}

export function removeModulatorCommand(s: MusicSection, id: string): MusicCommand {
  return setModulation(readModulators(s).filter((m) => m.id !== id), 'Remove modulator')
}

export type ModulatorPatch = Partial<Omit<Modulator, 'id' | 'targets'>>
export function updateModulatorCommand(s: MusicSection, id: string, patch: ModulatorPatch, label = 'Change modulator'): MusicCommand {
  return setModulation(readModulators(s).map((m) => (m.id === id ? { ...m, ...patch } : m)), label)
}

/** Assigns (or re-sets the depth/curve/range of) one target of a modulator. */
export function assignModulatorCommand(s: MusicSection, id: string, a: ModAssignment): MusicCommand {
  const key = modTargetKey(a)
  return setModulation(readModulators(s).map((m) => (m.id !== id ? m : { ...m, targets: [...m.targets.filter((x) => modTargetKey(x) !== key), a] })), 'Assign modulation')
}

export function unassignModulatorCommand(s: MusicSection, id: string, targetKey: string): MusicCommand {
  return setModulation(readModulators(s).map((m) => (m.id !== id ? m : { ...m, targets: m.targets.filter((x) => modTargetKey(x) !== targetKey) })), 'Remove modulation target')
}
