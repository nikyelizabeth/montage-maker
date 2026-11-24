/**
 * Playback glue that needs no Node or Electron (DAW-B7d2): the music section -> engine graph mapping, validation of the
 * renderer's transport / import requests (untrusted input), sequential placement of imported clips at the playhead, and the
 * rate gate that keeps `transportState` broadcasts to the renderer at or below 60 Hz.
 */
import { keyEdges } from './music/keyRouting'
import type { StemKeyOnly } from './music/stemsKey'
import { KEY_INSERT_KINDS, MAX_FOLLOW_PER_TRACK, buildGraphDescription, clipSourceFadeFields, compToClips, validateGraphDescription, type Checked, type CompInput, type CompTakeInput, type GraphClick, type GraphDescription, type GraphFollow, type GraphInsert, type GraphIr, type GraphTempoSeg, type MusicClipInput } from './audioGraph'
import type { EngineFollower } from './music/modulation'
import { graphTempoMap } from './music/graphTempo'
import { insertRequest, type MusicInsert } from './audioInserts'
import type { TransportAction } from './audioProtocol'
import { dbToGain } from './montage/audio'
import { MASTER_OUTPUT, OUTPUT_TRACK_TYPES, mixAncestors, type MusicSection, type MusicTrack } from './music/model'
import type { Comp } from './music/comping'
import { envelopeToGraph, readEnvelope } from './music/clipEnvelope'
import { defaultLayout, defaultRouting } from './music/channelLayout'
import { samplerFromInstrument } from './music/instrumentSampler'
import { convIrState, sectionIrSources } from './music/convIr'
import { isAudibleInMix, isMutedInMix, isTrackSoloSafe, mixOrder, trackOutput } from './music/mixer'
import { resolveSolo, soloTapMode, type SoloMode } from './monitorSection'
import { parseSurroundPan, planSpatialProcessing } from './music/surroundPan'
import { planObjectRender } from './music/objectAudio'

export const MAX_IMPORT_ITEMS = 64
export const MAX_REF_LENGTH = 2048
export const MAX_TRANSPORT_HZ = 60

const bad = (error: string): { ok: false; error: string } => ({ ok: false, error })
const isPlain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const whole = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi
const MAX_POS = 2 ** 40

// ---------------------------------------------------------------- music section -> graph

/** Key that identifies a media reference of a clip (project and library ids live in different spaces). */
export const mediaKey = (m: { kind: string; id: string }): string => `${m.kind}:${m.id}`

/** The comp a track plays (the first comp saved for it), or undefined: the track then plays its own clips unchanged. */
const trackComp = (section: MusicSection, trackId: string): Comp | undefined => {
  const c = (section.comps ?? []).find((k) => k.trackId === trackId) // same comp the take lanes panel edits
  return c && c.regions.length > 0 ? c : undefined // an empty comp never silences the track's own clips
}

/**
 * Media key -> file reference for every media the section's audio clips use, as `audio:playback:sync` wants it. `music` clips
 * resolve through `section.sources`; others through `other` (Library / project lookups of the caller). Unresolved keys are left
 * out, so those clips play silence and the sync still succeeds.
 */
export function sectionRefs(section: MusicSection, other: (m: { kind: string; id: string }) => string | undefined = () => undefined): Record<string, string> {
  const byId = new Map((section.sources ?? []).map((s) => [s.id, s.ref]))
  const out: Record<string, string> = {}
  // Convolution reverb impulse responses also name a project source by its bare id (shared/music/convIr.ts).
  for (const id of sectionIrSources(section)) {
    const ref = byId.get(id)
    if (ref !== undefined) out[id] = ref
  }
  for (const t of section.tracks) {
    // DAW-D10b: sampler zones name a project source by its bare id (not a mediaKey); the sample loader looks them up that way.
    for (const z of samplerFromInstrument(t.instrument as { [k: string]: unknown } | undefined)?.zones ?? []) {
      const ref = byId.get(z.media)
      if (ref !== undefined) out[z.media] = ref
    }
    if (t.type !== 'audio') continue
    const comp = trackComp(section, t.id)
    if (comp) {
      for (const r of comp.regions) {
        const take = (section.takes ?? []).find((k) => k.id === r.takeId)
        const ref = take ? byId.get(take.sourceId) : undefined
        if (take && ref !== undefined) out[mediaKey({ kind: 'music', id: take.sourceId })] = ref
      }
      continue
    }
    for (const c of t.clips ?? []) {
      const ref = c.media.kind === 'music' ? byId.get(c.media.id) : other(c.media)
      if (ref !== undefined) out[mediaKey(c.media)] = ref
    }
  }
  return out
}

/** Checks the metronome extra of `audio:playback:sync` (untrusted) with the graph's own click rules; 'bad' when refused. */
export function validateMetronomeGraph(raw: unknown): { clicks: GraphClick[]; clickGain?: number } | 'bad' {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return 'bad'
  const r = raw as { clicks?: unknown; clickGain?: unknown }
  const g = validateGraphDescription({ tracks: [], clicks: r.clicks, ...(r.clickGain !== undefined ? { clickGain: r.clickGain } : {}) })
  if (!g.ok || !g.value.clicks) return 'bad'
  return { clicks: g.value.clicks, ...(g.value.clickGain !== undefined ? { clickGain: g.value.clickGain } : {}) }
}

/** The project tempo map for tempo-synced inserts (buildGraphDescription writes it only when a chain has one). */
const withTempo = (section: MusicSection): { tempo?: GraphTempoSeg[] } => {
  const tempo = graphTempoMap(section)
  return tempo ? { tempo } : {}
}

/**
 * Graph for the section's audio tracks. `handleOf` gives the service handle of a media key; clips whose media has no handle
 * (not loaded, missing) are left out, so they play silence rather than failing the whole graph. Non-audio tracks carry no clips.
 */
export function sectionToGraph(section: MusicSection, handleOf: (key: string) => number | undefined, metronome?: { clicks: GraphClick[]; clickGain?: number }, keyOnly?: StemKeyOnly | null): Checked<GraphDescription> {
  // DAW-CARRY-2b: routing. Tracks go to the engine in mix order (sources before the buses and returns they feed).
  const order = mixOrder(section)
  const pos = new Map(order.map((id, i) => [id, i]))
  const stereo = JSON.stringify(defaultRouting(defaultLayout(), defaultLayout()))
  const byId = new Map(section.tracks.map((t) => [t.id, t]))
  for (const t of section.tracks) {
    const from = pos.get(t.id) ?? 0
    const targets = [...(OUTPUT_TRACK_TYPES.includes(t.type) && t.output && t.output.to !== MASTER_OUTPUT ? [t.output.to] : []), ...(t.sends ?? []).map((s) => s.to)]
    if (targets.some((to) => (pos.get(to) ?? -1) <= from)) return { ok: false, error: 'routing contains a cycle or a missing target' }
    if (t.output && OUTPUT_TRACK_TYPES.includes(t.type) && JSON.stringify(trackOutput(section, t.id).matrix) !== stereo) return { ok: false, error: 'only the stereo output map is supported by the engine' }
  }
  const ordered = order.map((id) => byId.get(id)).filter((t): t is MusicTrack => t !== undefined)
  // 3589a: the saved built-in chains play (and export: the offline render mixes this same graph). ARCH-builtin-fx-format-v2-g4:
  // an insert made by a newer version (unknown type or extra parameters) plays as an empty, bypassed position (insertRequest);
  // the mix render still refuses such a section (musicAudioLimitations names it), so no file is made without the effect.
  const irOf = (ins: MusicInsert): GraphIr | undefined => graphIrFor(section, ins, handleOf)
  // Sidechain keys that play (keyEdges drops dangling and looping ones, so a bad stored key never refuses the graph): the
  // source's graph index; mixOrder already put every source before its keyed track.
  const keyAt = new Map<string, number>()
  for (const e of keyEdges(section)) {
    const src = pos.get(e.from)
    if (src !== undefined && src < (pos.get(e.to) ?? -1)) keyAt.set(`${e.to}\u0000${e.pos}`, src)
  }
  const followOf = graphFollowers(section, pos)
  // R12b: a surround master sends its format and every valid track panner; a stereo/mono/unset master reads no panner data,
  // so its graph text is exactly as before. Invalid stored panner data plays at the default (the engine's default too).
  const spatial = planSpatialProcessing(section.master.format, ordered.map((t) => ({ id: t.id, channels: 2, surroundPan: t.surroundPan })))
  const panOf = (t: MusicTrack): { surroundPan: ReturnType<typeof parseSurroundPan> } | Record<string, never> =>
    spatial.spatial && t.surroundPan !== undefined && OUTPUT_TRACK_TYPES.includes(t.type) && !spatial.invalid.includes(t.id) ? { surroundPan: parseSurroundPan(t.surroundPan) } : {}
  // IMM-objects: only a wide master with at least one object fed by a graph output track loads the object stage; otherwise the
  // graph text is exactly as before. Objects whose track is missing / not an output track are skipped (they play nothing).
  const outputIds = new Set(ordered.filter((t) => OUTPUT_TRACK_TYPES.includes(t.type)).map((t) => t.id))
  const objectPlan = planObjectRender(section.master.format, section.objectAudio, (id) => (outputIds.has(id) ? 2 : undefined))
  const objects = spatial.spatial && objectPlan.active ? (section.objectAudio?.objects ?? []).filter((o) => objectPlan.matrices.has(o.id)).map((o) => ({ id: o.id, track: o.trackId, azimuth: o.azimuth, elevation: o.elevation, distance: o.distance, size: o.size, gainDb: o.gainDb })) : []
  return buildGraphDescription({
    sampleRate: section.sampleRate,
    masterGain: dbToGain(section.master.gainDb),
    ...(objects.length > 0 ? { objects } : {}),
    ...(section.master.inserts && section.master.inserts.length > 0 ? { masterInserts: graphChain(section.master.inserts, irOf) } : {}),
    ...(typeof section.master.panLawDb === 'number' ? { panLawDb: section.master.panLawDb } : {}),
    ...(metronome && metronome.clicks.length > 0 ? { clicks: metronome.clicks, ...(metronome.clickGain !== undefined ? { clickGain: metronome.clickGain } : {}) } : {}),
    ...withTempo(section),
    ...(followOf.has('master') ? { masterFollow: followOf.get('master') } : {}),
    ...(spatial.spatial ? { masterFormat: spatial.format } : {}),
    tracks: ordered.map((t) => {
      const folders = mixAncestors(section, t.id).map((a) => byId.get(a)).filter((a): a is MusicTrack => a?.type === 'folder')
      const folderGain = folders.reduce((g, f) => g * dbToGain(f.gainDb), 1)
      const to = OUTPUT_TRACK_TYPES.includes(t.type) ? trackOutput(section, t.id).to : MASTER_OUTPUT
      // Solo/mute are resolved here with the mixer rule (a soloed folder keeps its members audible; solo-safe returns stay up),
      // so the engine's own solo stays off. Audio, buses and returns use isAudibleInMix; instrument hosts still follow mute only
      // (their solo is applied in the instrument score path).
      const audible = (t.type === 'audio' || t.type === 'bus' || t.type === 'aux' || t.type === 'folder')
        ? isAudibleInMix(section, t.id)
        : !isMutedInMix(section, t.id)
      // Stem render (stemsKey.ts): a key-only track plays for its keys but feeds nothing outside the key-only set.
      const ko = keyOnly?.play.has(t.id) === true
      const toKept = to === MASTER_OUTPUT ? !ko : !ko || keyOnly!.play.has(to)
      const sends = (t.sends ?? []).filter((s) => !ko || keyOnly!.play.has(s.to))
      return {
      id: t.id,
      gain: dbToGain(t.gainDb),
      pan: t.pan,
      ...(t.inputTrimDb !== undefined && t.inputTrimDb !== 0 ? { trim: dbToGain(t.inputTrimDb) } : {}),
      mute: !audible || keyOnly?.silent.has(t.id) === true,
      solo: false,
      ...(to !== MASTER_OUTPUT && toKept ? { outputTo: to } : {}),
      ...(t.type === 'folder' || !toKept ? { noOutput: true } : {}),
      ...(t.invert === true ? { invert: true } : {}),
      ...(folderGain !== 1 ? { folderGain } : {}),
      ...(sends.length > 0 ? { sends: sends.map((s) => ({ to: s.to, level: dbToGain(s.level), post: s.post })) } : {}),
      ...(t.inserts && t.inserts.length > 0 ? { inserts: graphChain(t.inserts, irOf, (p) => keyAt.get(`${t.id}\u0000${p}`)) } : {}),
      ...(followOf.has(t.id) ? { follow: followOf.get(t.id) } : {}),
      ...panOf(t),
      clips: graphClipsOf(section, t, handleOf)
      }
    })
  })
}

/** The graph clips of one track: none for non-audio tracks, the comp for a comped track, else its loaded clips. */
function graphClipsOf(section: MusicSection, t: MusicTrack, handleOf: (key: string) => number | undefined): MusicClipInput[] {
  if (t.type !== 'audio') return []
  const comp = trackComp(section, t.id)
  // DAW-CARRY-3e: a track with a comp plays the comp (ordinary overlapping clips); its take sources are `music` sources.
  if (comp !== undefined) return compToClips((section.takes ?? []) as CompTakeInput[], comp as CompInput, (sourceId) => handleOf(mediaKey({ kind: 'music', id: sourceId })))
  return (t.clips ?? []).flatMap((c): MusicClipInput[] => {
    const handle = handleOf(mediaKey(c.media))
    if (handle === undefined) return []
    return [{
      id: c.id,
      startSample: c.start,
      lengthSamples: c.length,
      source: {
        kind: 'audio',
        handle,
        offset: c.sourceStart,
        gain: dbToGain(c.gainDb),
        // Labs crossfade shapes (equalPower) reach live/export via clipSourceFadeFields.
        ...clipSourceFadeFields(c),
        // MX-3: only a readable envelope is played; a hand-edited bad one is ignored (and kept in the file).
        ...envOf(c)
      }
    }]
  })
}

/**
 * EP-2 audio followers left by applyModulation (engine-only field): source graph index, only from an earlier track (any
 * track for the master, which plays after all of them). Insert targets carry the chain position (and parameter + range).
 */
function graphFollowers(section: MusicSection, pos: Map<string, number>): Map<string, GraphFollow[]> {
  const followOf = new Map<string, GraphFollow[]>()
  for (const f of (section as { followers?: readonly EngineFollower[] }).followers ?? []) {
    const src = pos.get(f.source)
    if (src === undefined || (f.target !== 'master' && src >= (pos.get(f.target) ?? -1))) continue
    const list = followOf.get(f.target) ?? []
    if (list.length >= MAX_FOLLOW_PER_TRACK) continue
    const prop = f.prop === 'pan' ? 1 : f.prop === 'insertMix' ? 2 : f.prop === 'insertParam' ? 3 : 0
    if (prop >= 2 && (f.pos === undefined || f.pos < 0)) continue
    if (prop === 3 && (f.param === undefined || f.param < 0 || f.min === undefined || f.max === undefined)) continue
    list.push({
      from: src, prop, attack: f.attackSec, release: f.releaseSec, bipolar: f.bipolar, depth: f.depth, curve: f.curve === 'exp' ? 1 : f.curve === 'log' ? 2 : 0, lo: f.lo, hi: f.hi,
      ...(prop >= 2 ? { pos: f.pos } : {}),
      ...(prop === 3 ? { param: f.param, min: f.min, max: f.max, log: f.log === true } : {})
    })
    followOf.set(f.target, list)
  }
  return followOf
}

/**
 * MX2j: what the LIVE graph plays for a monitor solo mode. In place: the section as is (sectionToGraph applies solo, today's
 * rule). AFL/PFL: soloing never changes the main mix (every solo flag cleared, mute still applies) and each soloed track (or
 * member of a soloed folder) feeds the solo bus through its engine tap (resolveSolo/soloTapMode). Playback only: renders and
 * exports never call this, so they keep the in-place rule.
 */
export function playbackSoloPlan(section: MusicSection, mode: SoloMode): { section: MusicSection; taps: Map<string, 1 | 2> } {
  if (mode === 'in-place') return { section, taps: new Map() }
  const byId = new Map(section.tracks.map((t) => [t.id, t]))
  const soloed = (t: MusicTrack): boolean => t.type !== 'folder' && (t.solo || mixAncestors(section, t.id).some((a) => byId.get(a)?.type === 'folder' && byId.get(a)?.solo === true))
  const routing = resolveSolo(section.tracks.map((t) => ({ id: t.id, solo: soloed(t), soloSafe: isTrackSoloSafe(t), mute: t.mute })), { mode, exclusive: false })
  const taps = new Map<string, 1 | 2>()
  for (const r of routing) { const tap = soloTapMode(r.soloBus); if (tap !== 0) taps.set(r.id, tap) }
  return { section: section.tracks.some((t) => t.solo) ? { ...section, tracks: section.tracks.map((t) => (t.solo ? { ...t, solo: false } : t)) } : section, taps }
}

/** 3589a: a saved chain as graph positions (the same fields `setInsert` sends: native type id, bypass, dry/wet, parameters). */
export function graphChain(list: readonly MusicInsert[], irOf: (ins: MusicInsert) => GraphIr | undefined = () => undefined, keyOf: (pos: number) => number | undefined = () => undefined): GraphInsert[] {
  return list.map((x, pos) => {
    const r = insertRequest('', 0, x)
    const ir = r.kind !== 0 ? irOf(x) : undefined
    const key = KEY_INSERT_KINDS.includes(r.kind) ? keyOf(pos) : undefined
    return { kind: r.kind, bypass: r.bypass, mix: r.mix, params: r.params, ...(ir ? { ir } : {}), ...(key !== undefined ? { key } : {}) }
  })
}

/** Handle keys of a user impulse response's clips (the second clip carries R->L / R->R of a 4-channel IR). */
export const irClipKey = (source: string, second = false): string => `${second ? 'ir2' : 'ir'}:${source}`

/**
 * The graph `ir` field of a convolution reverb that plays its own file, when its clips are loaded (`handleOf(irClipKey(..))`);
 * undefined otherwise (the built-in IR plays; convIrState gives the editor the reason).
 */
export function graphIrFor(section: Pick<MusicSection, 'sources'>, ins: MusicInsert, handleOf: (key: string) => number | undefined): GraphIr | undefined {
  const st = convIrState(ins, section)
  if (st.kind !== 'user') return undefined
  const channels = st.source.channels as 1 | 2 | 4
  const clip = handleOf(irClipKey(st.source.id))
  const clip2 = channels === 4 ? handleOf(irClipKey(st.source.id, true)) : undefined
  if (clip === undefined || (channels === 4 && clip2 === undefined)) return undefined
  return { clip, ...(clip2 !== undefined ? { clip2 } : {}), channels }
}

const envOf = (c: { gainEnv?: unknown; length: number }): { env?: Array<[number, number]> } => {
  const e = readEnvelope(c.gainEnv, c.length)
  return e ? { env: envelopeToGraph(e) } : {}
}

// ---------------------------------------------------------------- request validation

/** Transport request from the renderer: only the four actions, integer sample positions in range. No `atSample` from the UI. */
export function validateTransportRequest(v: unknown): Checked<TransportAction> {
  if (!isPlain(v)) return bad('bad transport request')
  const keys = Object.keys(v)
  const only = (allowed: string[]): boolean => keys.every((k) => allowed.includes(k))
  switch (v['action']) {
    case 'play':
    case 'stop':
      return only(['action']) ? { ok: true, value: { action: v['action'] } } : bad('bad transport request')
    case 'locate':
      if (!only(['action', 'position']) || !whole(v['position'], 0, MAX_POS)) return bad('bad position')
      return { ok: true, value: { action: 'locate', position: v['position'] } }
    case 'loop':
      if (!only(['action', 'start', 'end', 'enabled']) || !whole(v['start'], 0, MAX_POS) || !whole(v['end'], 0, MAX_POS) || typeof v['enabled'] !== 'boolean') return bad('bad loop')
      if (v['end'] <= v['start']) return bad('loop end must be after start')
      return { ok: true, value: { action: 'loop', start: v['start'], end: v['end'], enabled: v['enabled'] } }
    default:
      return bad('unknown transport action')
  }
}

export interface ImportRequest { refs: string[]; playhead: number; sampleRate: number }

/** Import request: references only (a local path or an `mmlib:` reference), never file contents. */
export function validateImportRequest(v: unknown): Checked<ImportRequest> {
  if (!isPlain(v) || !Object.keys(v).every((k) => ['refs', 'playhead', 'sampleRate'].includes(k))) return bad('bad import request')
  const refs = v['refs']
  if (!Array.isArray(refs) || refs.length < 1 || refs.length > MAX_IMPORT_ITEMS) return bad('bad number of items')
  if (!refs.every((r) => typeof r === 'string' && r.length > 0 && r.length <= MAX_REF_LENGTH && !/[\u0000-\u001f]/.test(r))) return bad('bad reference')
  if (!whole(v['playhead'], 0, MAX_POS)) return bad('bad playhead')
  if (!whole(v['sampleRate'], 8000, 384000)) return bad('bad sample rate')
  return { ok: true, value: { refs: refs as string[], playhead: v['playhead'], sampleRate: v['sampleRate'] } }
}

/** Start positions for imported items placed one after another from the playhead (lengths in project samples). */
export function placeSequential(playhead: number, lengths: readonly number[]): number[] {
  const out: number[] = []
  let at = playhead
  for (const n of lengths) {
    out.push(at)
    at += n
  }
  return out
}

/** Length in project samples of a source of `seconds` at `sampleRate` (rounded up, at least 1). */
export const lengthInSamples = (seconds: number, sampleRate: number): number => Math.max(1, Math.ceil(seconds * sampleRate))

/** Seconds of timeline shown on the transport ruler (from 0). */
export const WINDOW_SECONDS = 60

/** Loop range in project samples as the transport bar keeps it (null: not set yet). */
export interface LoopRange { start: number | null; end: number | null; enabled: boolean }

/** Project sample under a click at `x` px of a ruler `width` px wide, showing WINDOW_SECONDS from 0; clamped to the window. */
export function rulerSample(x: number, width: number, sampleRate: number): number {
  if (!(width > 0) || !(sampleRate > 0) || !Number.isFinite(x)) return 0
  const f = Math.min(1, Math.max(0, x / width))
  return Math.round(f * WINDOW_SECONDS * sampleRate)
}

// ---------------------------------------------------------------- broadcast rate gate

export interface GateClock {
  now(): number
  setTimer(fn: () => void, ms: number): unknown
  clearTimer(t: unknown): void
}
const realClock: GateClock = { now: () => Date.now(), setTimer: (fn, ms) => setTimeout(fn, ms), clearTimer: (t) => clearTimeout(t as NodeJS.Timeout) }

/**
 * Leading + trailing rate limiter: at most `hz` calls of `emit` per second; the latest value always gets out (trailing), older
 * ones that arrive in the same interval are dropped. A state change is therefore never lost, only thinned.
 */
export class RateGate<T> {
  private last = -Infinity
  private latest: { v: T } | null = null
  private timer: unknown = null
  private readonly interval: number
  private readonly emit: (v: T) => void
  private readonly clock: GateClock

  constructor(emit: (v: T) => void, hz = MAX_TRANSPORT_HZ, clock: GateClock = realClock) {
    if (!(hz > 0) || hz > MAX_TRANSPORT_HZ) throw new Error('rate out of range')
    this.emit = emit
    this.clock = clock
    this.interval = 1000 / hz
  }

  push(v: T): void {
    const wait = this.last + this.interval - this.clock.now()
    if (wait <= 0 && this.timer === null) {
      this.last = this.clock.now()
      this.emit(v)
      return
    }
    this.latest = { v }
    this.timer ??= this.clock.setTimer(() => {
      this.timer = null
      const l = this.latest
      this.latest = null
      if (l) {
        this.last = this.clock.now()
        this.emit(l.v)
      }
    }, Math.max(0, wait))
  }

  dispose(): void {
    if (this.timer !== null) this.clock.clearTimer(this.timer)
    this.timer = null
    this.latest = null
  }
}
