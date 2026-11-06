/**
 * Channel-layout model and default routing for tracks, buses and clips (DAW-C1). Pure data, no audio, no UI, no I/O.
 *
 * Five things stay distinct (ADDENDUM-IMMERSIVE-AUDIO): a layout is either
 *  - `speakers`: an ordered list of channels, each a speaker role with an optional position (azimuth, elevation, distance), or
 *    a discrete index (a channel without speaker meaning, used inside a speaker list if needed);
 *  - `discrete`: N discrete channels with no speaker meaning. `count` is any safe integer >= 1; nothing is allocated per channel.
 * Standard speaker layouts come from `STANDARD_LAYOUTS`. Stereo (`2.0`) is the default for new tracks, buses and clips, so a
 * stereo project never pays for wide buses.
 *
 * Routing is a sparse matrix (source channel -> destination channel, gain). `defaultRouting` builds the documented default
 * maps (see `defaultRouting` below). Its coefficients are the usual -3 dB (√½) and -6 dB (0.5) folds; they are defaults,
 * not a certified downmix.
 *
 * Device channel modes, file channel masks and codec ceilings are NOT decided here (see docs/spec/2026-11-05-limits-register.md,
 * section E). The sample-rate value accepts up to 192 kHz; device support is checked in the DAW-B2 paths.
 *
 * Everything read from a project file goes through `parseLayout`, `parseRoutingMatrix` or `parseSampleRate`. They reject unknown
 * roles and non-safe-integer counts, and throw `ChannelLayoutError`.
 */

export const SPEAKER_ROLES = [
  'L', 'R', 'C', 'LFE',
  'Ls', 'Rs', // side surround (5.1)
  'Lss', 'Rss', 'Lrs', 'Rrs', // side and rear surround (7.1)
  'Lw', 'Rw', // wide front (9.1)
  'Lsx', 'Rsx', // extra surround pair (11.1)
  'Ltf', 'Rtf', 'Ltm', 'Rtm', 'Ltb', 'Rtb', 'Lts', 'Rts', // height (x.x.N)
] as const
export type SpeakerRole = typeof SPEAKER_ROLES[number]

const ROLE_SET: ReadonlySet<string> = new Set(SPEAKER_ROLES)

export interface SpeakerPosition {
  /** Degrees, -180..180 (0 = front, positive = left). */
  azimuth?: number
  /** Degrees, -90..90 (0 = ear level). */
  elevation?: number
  /** Metres, >= 0. */
  distance?: number
}

export type ChannelSpec =
  | { kind: 'speaker'; role: SpeakerRole; position?: SpeakerPosition }
  | { kind: 'discrete'; index: number }

export interface SpeakerLayout {
  kind: 'speakers'
  id: string
  name: string
  channels: ChannelSpec[]
}

export interface DiscreteLayout {
  kind: 'discrete'
  id: string
  name: string
  /** Safe integer >= 1. Not a speaker layout: channel i has no speaker meaning. */
  count: number
}

export type Layout = SpeakerLayout | DiscreteLayout

export class ChannelLayoutError extends Error {}

/** Stereo is the default for new tracks, buses and clips. */
export const DEFAULT_LAYOUT_ID = '2.0'

/** Route gains are linear and bounded like the audio graph's gain (DAW-B3: 0..4). */
export const MAX_ROUTE_GAIN = 4

/** Sample-rate value model: accepted up to 192 kHz; device support is checked in DAW-B2. */
export const MIN_SAMPLE_RATE_HZ = 8000
export const MAX_SAMPLE_RATE_HZ = 192000

const SQRT_HALF = Math.SQRT1_2

// Ear-level and LFE roles of a 9.1 base (used by 9.1.x and 11.1.x).
const BASE_9_1: SpeakerRole[] = ['L', 'R', 'C', 'LFE', 'Lss', 'Rss', 'Lrs', 'Rrs', 'Lw', 'Rw']
const BASE_7_1: SpeakerRole[] = ['L', 'R', 'C', 'LFE', 'Lss', 'Rss', 'Lrs', 'Rrs']

function preset(id: string, name: string, roles: SpeakerRole[]): SpeakerLayout {
  return { kind: 'speakers', id, name, channels: roles.map(role => ({ kind: 'speaker', role })) }
}

/**
 * Standard speaker layouts. Channel counts: mono 1, 2.0 2, 5.1 6, 5.1.2 8, 7.1 8, 7.1.4 12, 7.1.6 14, 9.1.4 14, 9.1.6 16,
 * 11.1.2 14, 11.1.8 20. Role order follows the usual channel order of each layout (LFE after the front channels).
 * 11.1 ear-level extras use roles Lsx/Rsx: the exact positions must be confirmed against the cited standard before a
 * spatial panner uses them.
 */
export const STANDARD_LAYOUTS: readonly SpeakerLayout[] = [
  preset('mono', 'Mono', ['C']),
  preset('2.0', 'Stereo (2.0)', ['L', 'R']),
  preset('5.1', '5.1', ['L', 'R', 'C', 'LFE', 'Ls', 'Rs']),
  preset('5.1.2', '5.1.2', ['L', 'R', 'C', 'LFE', 'Ls', 'Rs', 'Ltf', 'Rtf']),
  preset('7.1', '7.1', BASE_7_1),
  preset('7.1.4', '7.1.4', [...BASE_7_1, 'Ltf', 'Rtf', 'Ltb', 'Rtb']),
  preset('7.1.6', '7.1.6', [...BASE_7_1, 'Ltf', 'Rtf', 'Ltm', 'Rtm', 'Ltb', 'Rtb']),
  preset('9.1.4', '9.1.4', [...BASE_9_1, 'Ltf', 'Rtf', 'Ltb', 'Rtb']),
  preset('9.1.6', '9.1.6', [...BASE_9_1, 'Ltf', 'Rtf', 'Ltm', 'Rtm', 'Ltb', 'Rtb']),
  preset('11.1.2', '11.1.2', [...BASE_9_1, 'Lsx', 'Rsx', 'Ltf', 'Rtf']),
  preset('11.1.8', '11.1.8', [...BASE_9_1, 'Lsx', 'Rsx', 'Ltf', 'Rtf', 'Ltm', 'Rtm', 'Ltb', 'Rtb', 'Lts', 'Rts']),
]

export function getStandardLayout(id: string): SpeakerLayout | undefined {
  return STANDARD_LAYOUTS.find(l => l.id === id)
}

/** The default layout for new tracks, buses and clips: stereo. */
export function defaultLayout(): SpeakerLayout {
  const l = getStandardLayout(DEFAULT_LAYOUT_ID)
  if (!l) throw new ChannelLayoutError('default layout missing from registry')
  return l
}

export function layoutChannelCount(layout: Layout): number {
  return layout.kind === 'discrete' ? layout.count : layout.channels.length
}

/** Channel `i` of a layout (0-based). Discrete layouts return a discrete spec without allocating the list. */
export function layoutChannelAt(layout: Layout, i: number): ChannelSpec {
  if (!Number.isSafeInteger(i) || i < 0 || i >= layoutChannelCount(layout)) throw new ChannelLayoutError(`channel ${i} out of range`)
  return layout.kind === 'discrete' ? { kind: 'discrete', index: i } : layout.channels[i]
}

/** LFE channels in a layout (discrete layouts have none). */
export function lfeChannelIndices(layout: Layout): number[] {
  if (layout.kind === 'discrete') return []
  const out: number[] = []
  layout.channels.forEach((c, i) => { if (c.kind === 'speaker' && c.role === 'LFE') out.push(i) })
  return out
}

export function isStereo(layout: Layout): boolean {
  return layout.kind === 'speakers' && layout.channels.length === 2
    && layout.channels[0].kind === 'speaker' && layout.channels[0].role === 'L'
    && layout.channels[1].kind === 'speaker' && layout.channels[1].role === 'R'
}

/** A custom speaker layout. Validated like any project-file layout. */
export function customSpeakerLayout(id: string, name: string, channels: ChannelSpec[]): SpeakerLayout {
  return parseLayout({ kind: 'speakers', id, name, channels }) as SpeakerLayout
}

/** N discrete channels. `count` must be a safe integer >= 1; there is no other maximum in the model. */
export function discreteLayout(id: string, name: string, count: number): DiscreteLayout {
  return parseLayout({ kind: 'discrete', id, name, count }) as DiscreteLayout
}

// ---------- validation (project files) ----------

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function requireRecord(v: unknown, what: string): Record<string, unknown> {
  if (!isRecord(v)) throw new ChannelLayoutError(`${what}: expected an object`)
  return v
}

function requireNonEmptyString(v: unknown, what: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new ChannelLayoutError(`${what}: expected a non-empty string`)
  return v
}

function requireCount(v: unknown, what: string): number {
  if (!Number.isSafeInteger(v) || (v as number) < 1) throw new ChannelLayoutError(`${what}: expected a safe integer >= 1`)
  return v as number
}

function requireIndex(v: unknown, what: string): number {
  if (!Number.isSafeInteger(v) || (v as number) < 0) throw new ChannelLayoutError(`${what}: expected a safe integer >= 0`)
  return v as number
}

function requireFinite(v: unknown, what: string, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) {
    throw new ChannelLayoutError(`${what}: expected a finite number in ${min}..${max}`)
  }
  return v
}

function parsePosition(v: unknown): SpeakerPosition {
  const o = requireRecord(v, 'position')
  const out: SpeakerPosition = {}
  if (o.azimuth !== undefined) out.azimuth = requireFinite(o.azimuth, 'azimuth', -180, 180)
  if (o.elevation !== undefined) out.elevation = requireFinite(o.elevation, 'elevation', -90, 90)
  if (o.distance !== undefined) out.distance = requireFinite(o.distance, 'distance', 0, Number.MAX_VALUE)
  return out
}

function parseChannel(v: unknown): ChannelSpec {
  const o = requireRecord(v, 'channel')
  if (o.kind === 'discrete') return { kind: 'discrete', index: requireIndex(o.index, 'discrete index') }
  if (o.kind !== 'speaker') throw new ChannelLayoutError('channel: kind must be "speaker" or "discrete"')
  if (typeof o.role !== 'string' || !ROLE_SET.has(o.role)) throw new ChannelLayoutError(`unknown speaker role: ${String(o.role)}`)
  const out: ChannelSpec = { kind: 'speaker', role: o.role as SpeakerRole }
  if (o.position !== undefined) out.position = parsePosition(o.position)
  return out
}

/** Parses and validates an untrusted layout (project file, IPC). Throws `ChannelLayoutError`. */
export function parseLayout(value: unknown): Layout {
  const o = requireRecord(value, 'layout')
  const id = requireNonEmptyString(o.id, 'layout id')
  const name = requireNonEmptyString(o.name, 'layout name')
  if (o.kind === 'discrete') return { kind: 'discrete', id, name, count: requireCount(o.count, 'discrete count') }
  if (o.kind !== 'speakers') throw new ChannelLayoutError('layout: kind must be "speakers" or "discrete"')
  if (!Array.isArray(o.channels) || o.channels.length === 0) throw new ChannelLayoutError('layout: channels must be a non-empty array')
  return { kind: 'speakers', id, name, channels: o.channels.map(parseChannel) }
}

// ---------- routing ----------

export interface Route { from: number; to: number; gain: number }

/** Sparse routing matrix: `routes` lists every non-zero crosspoint. No duplicate (from, to) pairs. */
export interface RoutingMatrix { sourceCount: number; destCount: number; routes: Route[] }

export function parseRoutingMatrix(value: unknown): RoutingMatrix {
  const o = requireRecord(value, 'routing')
  const sourceCount = requireCount(o.sourceCount, 'sourceCount')
  const destCount = requireCount(o.destCount, 'destCount')
  if (!Array.isArray(o.routes)) throw new ChannelLayoutError('routing: routes must be an array')
  const seen = new Set<string>()
  const routes = o.routes.map((r): Route => {
    const x = requireRecord(r, 'route')
    const from = requireIndex(x.from, 'route from')
    const to = requireIndex(x.to, 'route to')
    if (from >= sourceCount) throw new ChannelLayoutError(`route from ${from} outside ${sourceCount} source channels`)
    if (to >= destCount) throw new ChannelLayoutError(`route to ${to} outside ${destCount} destination channels`)
    const key = `${from}:${to}`
    if (seen.has(key)) throw new ChannelLayoutError(`duplicate route ${key}`)
    seen.add(key)
    return { from, to, gain: requireFinite(x.gain, 'route gain', 0, MAX_ROUTE_GAIN) }
  })
  return { sourceCount, destCount, routes }
}

export function parseSampleRate(value: unknown): number {
  if (!Number.isSafeInteger(value) || (value as number) < MIN_SAMPLE_RATE_HZ || (value as number) > MAX_SAMPLE_RATE_HZ) {
    throw new ChannelLayoutError(`sample rate: expected an integer ${MIN_SAMPLE_RATE_HZ}..${MAX_SAMPLE_RATE_HZ} Hz`)
  }
  return value as number
}

/** Roles that may stand in for each other when a layout lacks the exact role (same side). */
const LEFT_SURROUND: SpeakerRole[] = ['Ls', 'Lss', 'Lrs', 'Lsx']
const RIGHT_SURROUND: SpeakerRole[] = ['Rs', 'Rss', 'Rrs', 'Rsx']

/** The role itself first, then the other surround roles on the same side in a fixed order. */
function equivalentRoles(role: SpeakerRole): SpeakerRole[] {
  const group = LEFT_SURROUND.includes(role) ? LEFT_SURROUND : RIGHT_SURROUND.includes(role) ? RIGHT_SURROUND : null
  if (!group) return [role]
  return [role, ...group.filter(r => r !== role)]
}

interface Fallback { to: SpeakerRole[]; gain: number }

/** Fallbacks used when no equivalent role exists in the destination; the first group whose roles all exist is used. */
function fallbacks(role: SpeakerRole): Fallback[] {
  if (role === 'LFE') return []
  if (role === 'C') return [{ to: ['L', 'R'], gain: SQRT_HALF }]
  if (role === 'L' || role === 'R') return [{ to: ['C'], gain: SQRT_HALF }]
  const side: SpeakerRole = role[0] === 'L' ? 'L' : 'R'
  if (role === 'Lw' || role === 'Rw') return [{ to: [side], gain: 1 }, { to: ['C'], gain: SQRT_HALF }]
  return [{ to: [side], gain: SQRT_HALF }, { to: ['C'], gain: 0.5 }]
}

function speakerRoutes(src: ChannelSpec[], dst: ChannelSpec[]): Route[] {
  const dstIndex = new Map<string, number>()
  dst.forEach((c, j) => { if (c.kind === 'speaker' && !dstIndex.has(c.role)) dstIndex.set(c.role, j) })
  const routes: Route[] = []
  // Destination channels already fed by an exact or equivalent route; a second source sharing one gets √½ so folds never add up to +6 dB.
  const fed = new Set<number>()
  const pending: Array<{ i: number; role: SpeakerRole }> = []
  // pass 1: exact role matches at gain 1
  src.forEach((c, i) => {
    if (c.kind !== 'speaker') return
    const j = dstIndex.get(c.role)
    if (j !== undefined) { routes.push({ from: i, to: j, gain: 1 }); fed.add(j) } else pending.push({ i, role: c.role })
  })
  // pass 2: equivalent role on the same side (Ls/Lss/Lrs/Lsx), first free one
  const unrouted: Array<{ i: number; role: SpeakerRole }> = []
  for (const p of pending) {
    const alt = equivalentRoles(p.role).slice(1).find(r => dstIndex.has(r))
    if (alt === undefined) { unrouted.push(p); continue }
    const j = dstIndex.get(alt)!
    routes.push({ from: p.i, to: j, gain: fed.has(j) ? SQRT_HALF : 1 })
    fed.add(j)
  }
  // pass 3: folds to other roles; the first group whose destination roles all exist is used
  for (const p of unrouted) {
    for (const fb of fallbacks(p.role)) {
      if (fb.to.every(r => dstIndex.has(r))) {
        for (const r of fb.to) routes.push({ from: p.i, to: dstIndex.get(r)!, gain: fb.gain })
        break
      }
    }
    // no group matches: the channel is dropped (LFE into a layout without LFE, for example)
  }
  return routes
}

/**
 * Default routing map from `src` to `dst`:
 *  - speaker to speaker, in three passes: (1) an exact role match at gain 1; (2) else an equivalent role on the same side
 *    (Ls/Lss/Lrs/Lsx) at gain 1, or √½ when another source already feeds that channel; (3) else a fold: L/R -> C at √½;
 *    C -> L and R at √½; other side, wide and height channels -> their side's L/R at √½ (wide: 1), else -> C at 0.5
 *    (wide: √½). LFE is dropped unless the destination has LFE. Destination channels nothing feeds stay silent.
 *  - discrete to discrete, and discrete to or from speakers: channel i goes to channel i (gain 1) while both exist.
 * Routing from a layout to itself is the identity. Discrete-to-discrete routes grow with the smaller count (no per-channel
 * limit, but the matrix holds one route per channel).
 */
export function defaultRouting(src: Layout, dst: Layout): RoutingMatrix {
  const sourceCount = layoutChannelCount(src)
  const destCount = layoutChannelCount(dst)
  let routes: Route[]
  if (src.kind === 'speakers' && dst.kind === 'speakers') {
    routes = speakerRoutes(src.channels, dst.channels)
  } else {
    const n = Math.min(sourceCount, destCount)
    routes = []
    for (let i = 0; i < n; i++) routes.push({ from: i, to: i, gain: 1 })
  }
  return { sourceCount, destCount, routes }
}
