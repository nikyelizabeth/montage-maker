/**
 * DAW-D8c checkpoint 6c: Main-side domain mapping. Pure function from the validated project MIDI data + tempo map to the
 * `renderOffline.instruments` payload (tracks + sorted wire score). Main owns project/track/origin/tempo authority; the
 * service only receives the result. Nothing here is dropped silently: anything that cannot be played (SysEx, too many
 * tracks/events, bad ranges) returns an error and the caller keeps the unsupported-MIDI refusal.
 */
import type { MidiWireEvent } from '../audioMidi'
import { MAX_INSTRUMENT_TRACKS, MAX_OFFLINE_SCORE, type WireInstrumentTrack } from '../audioProtocol'
import { builtinPreset } from './instrumentPresets'
import { EXPRESSION_CAPS, planExpression, readExpressionMap, type ExprEvent, type ExprNote } from './expressionMaps'
import { TempoMap } from './timebase'
import type { MidiClip, MidiData } from './midi'
import type { MusicSection } from './model'

const INSTRUMENT_TYPES: readonly string[] = ['midi', 'instrument', 'drum']
export interface InstrumentScore { tracks: WireInstrumentTrack[]; score: MidiWireEvent[] }
export type InstrumentScoreResult = { ok: true; value: InstrumentScore } | { ok: false; reason: string }

/**
 * Test-hooks export entry (DAW-D8c): the audio-only view of a section whose MIDI is rendered by the instrument path.
 * Instrument/MIDI/drum tracks and the MIDI data are removed so the unchanged audio graph/refusal logic sees only audio.
 * Anything else unsupported (folders, sends, inserts, comps, other track types) still hits the refusal on the result.
 */
export function audioOnlySection<T extends Pick<MusicSection, 'tracks' | 'midi'>>(section: T): T {
  const { midi: _midi, ...rest } = section
  void _midi
  const audio = section.tracks.filter((t) => !INSTRUMENT_TYPES.includes(t.type))
  // Solo spans both kinds: a soloed instrument track (and no soloed audio track) silences the unsoloed audio tracks.
  const instrumentSolo = section.tracks.some((t) => INSTRUMENT_TYPES.includes(t.type) && t.solo && !t.mute)
  const audioSolo = audio.some((t) => t.solo && !t.mute)
  const tracks = instrumentSolo && !audioSolo ? audio.map((t) => ({ ...t, mute: true })) : audio
  return { ...rest, tracks } as T
}

type TrackOf = Pick<MusicSection, 'tracks'>['tracks'][number]
type PushFn = (at: number, track: number, kind: MidiWireEvent['kind'], channel: number, number: number, value: number, order: number) => void
interface ScoreCtx { map: TempoMap; startSample: number; end: number; push: PushFn }

/** Which instrument tracks reach the wire (muted/unused/soloed-out ones do not), or why the range cannot be built. */
function selectWireTracks(section: Pick<MusicSection, 'tracks'>, midi: MidiData): { tracks: TrackOf[]; wire: Map<string, number>; out: WireInstrumentTrack[] } | { reason: string } {
  const tracks = section.tracks.filter((t) => INSTRUMENT_TYPES.includes(t.type))
  const wire = new Map<string, number>()
  const used = new Set(midi.clips.map((c) => c.trackId))
  const out: WireInstrumentTrack[] = []
  for (const t of tracks) {
    if (!used.has(t.id) || t.mute) continue
    if (out.length >= MAX_INSTRUMENT_TRACKS) return { reason: `more than ${MAX_INSTRUMENT_TRACKS} instrument tracks` }
    wire.set(t.id, out.length + 1)
    // DAW-D9: a known built-in preset sends its voice; no preset or an unknown/third-party id plays the default voice (the id is kept in the project).
    const voice = t.instrument ? builtinPreset(t.instrument.preset)?.voice : undefined
    out.push({ id: t.id, track: out.length + 1, ...(voice ? { voice: { ...voice } } : {}) })
  }
  // A soloed audio track also silences unsoloed instrument tracks.
  const soloed = section.tracks.some((t) => t.solo && !t.mute && (wire.has(t.id) || !INSTRUMENT_TYPES.includes(t.type)))
  if (soloed) {
    for (const t of tracks) if (!t.solo && wire.has(t.id)) wire.delete(t.id)
  }
  for (const c of midi.clips) if (!wire.has(c.trackId) && !tracks.some((t) => t.id === c.trackId)) return { reason: 'MIDI clip references a track that is not a MIDI/instrument/drum track' }
  return { tracks, wire, out }
}

/** Expression-map plans per wired track (events + the channel of the note starting at each tick). */
function planExpressionTracks(tracks: readonly TrackOf[], wire: Map<string, number>, clips: readonly MidiClip[]): { planned: Map<string, ExprEvent[]>; channelAt: Map<string, Map<number, number>> } | { reason: string } {
  const planned = new Map<string, ExprEvent[]>()
  const channelAt = new Map<string, Map<number, number>>()
  for (const t of tracks) {
    const em = wire.has(t.id) ? readExpressionMap(t.expressionMap) : null
    if (!em) continue
    const src: ExprNote[] = []
    const ch = new Map<number, number>()
    for (const c of clips) {
      if (c.trackId !== t.id) continue
      for (const n of c.notes) {
        src.push({ tick: c.startTick + n.tick, durTicks: n.duration, pitch: n.pitch, velocity: n.velocity })
        if (!ch.has(c.startTick + n.tick)) ch.set(c.startTick + n.tick, n.channel)
      }
    }
    const events = planExpression(src, em)
    if (events.length >= EXPRESSION_CAPS.outputEvents) return { reason: `expression map output exceeds ${EXPRESSION_CAPS.outputEvents} events` }
    planned.set(t.id, events)
    channelAt.set(t.id, ch)
  }
  return { planned, channelAt }
}

function pushExpressionEvents(ctx: ScoreCtx, track: number, events: readonly ExprEvent[], ch: Map<number, number>): void {
  const { map, startSample, end, push } = ctx
  const first = ch.values().next().value ?? 0
  // Mid-song start: the articulation in force at the range start is chased (last earlier keyswitch plays at render sample 0).
  let chase: ExprEvent | null = null
  for (const e of events) if (e.kind === 'note' && e.keyswitch && map.ticksToSamples(e.tick + e.durTicks) <= startSample) chase = e
  if (chase && chase.kind === 'note') {
    push(startSample, track, 'noteOn', first, chase.pitch, chase.velocity, 2)
    push(startSample + 1, track, 'noteOff', first, chase.pitch, 0, 0)
  }
  for (const e of events) {
    const channel = ch.get(e.tick) ?? ch.get(e.tick + 1) ?? first
    if (e.kind === 'cc') {
      if (map.ticksToSamples(e.tick) < end) push(map.ticksToSamples(e.tick), track, 'cc', channel, e.cc, e.value, 1)
      continue
    }
    const on = map.ticksToSamples(e.tick)
    const off = map.ticksToSamples(e.tick + e.durTicks)
    if (off <= startSample || on >= end) continue
    push(on, track, 'noteOn', channel, e.pitch, e.velocity, 2)
    if (off < end) push(off, track, 'noteOff', channel, e.pitch, 0, 0)
  }
}

function pushPlainNotes(ctx: ScoreCtx, c: MidiClip, track: number): void {
  const { map, startSample, end, push } = ctx
  for (const n of c.notes) {
    const on = map.ticksToSamples(c.startTick + n.tick)
    const off = map.ticksToSamples(c.startTick + n.tick + n.duration)
    if (off <= startSample || on >= end) continue
    push(on, track, 'noteOn', n.channel, n.pitch, n.velocity, 2)
    if (off < end) push(off, track, 'noteOff', n.channel, n.pitch, n.releaseVelocity ?? 0, 0)
  }
}

/** Controller events of one clip; returns a refusal reason (SysEx) or null. */
function pushClipEvents(ctx: ScoreCtx, c: MidiClip, track: number): string | null {
  const { map, end, push } = ctx
  for (const e of c.events) {
    if (e.type === 'sysex') return 'SysEx is not supported by the instrument'
    const at = map.ticksToSamples(c.startTick + e.tick)
    if (at >= end) continue
    // Controller state before the range is chased to sample 0 so the sound matches a full-length render.
    if (e.type === 'cc' || e.type === 'polyPressure') push(at, track, e.type, e.channel, e.number ?? 0, e.value ?? 0, 1)
    else push(at, track, e.type, e.channel, 0, e.value ?? 0, 1)
  }
  return null
}

/** Notes already sounding at `startSample` start at render sample 0 (a note is never dropped for starting early). */
export function buildInstrumentScore(section: Pick<MusicSection, 'tracks' | 'tempoMap' | 'timeSigMap' | 'sampleRate' | 'midi'>, startSample: number, lengthSamples: number): InstrumentScoreResult {
  const midi: MidiData | undefined = section.midi
  if (!midi || midi.clips.length === 0) return { ok: false, reason: 'no MIDI clips' }
  if (!Number.isSafeInteger(startSample) || startSample < 0 || !Number.isSafeInteger(lengthSamples) || lengthSamples < 1) return { ok: false, reason: 'invalid render range' }
  const sel = selectWireTracks(section, midi)
  if ('reason' in sel) return { ok: false, reason: sel.reason }
  const { tracks, wire, out } = sel
  let map: TempoMap
  try { map = new TempoMap({ tempo: section.tempoMap, sig: section.timeSigMap }, section.sampleRate) } catch (e) { return { ok: false, reason: (e as Error).message } }
  const end = startSample + lengthSamples
  const rows: { e: MidiWireEvent; order: number; at: number }[] = []
  const push = (at: number, track: number, kind: MidiWireEvent['kind'], channel: number, number: number, value: number, order: number): void => {
    rows.push({ e: { sample: Math.max(0, at - startSample), track, eventId: 0, kind, channel, number, value }, order, at })
  }
  const ctx: ScoreCtx = { map, startSample, end, push }
  try {
    // MX-expression-maps-live: a track's expression map is a playback transform over ALL its clips (keyswitch once per change),
    // never baked into clip notes. Tracks without a valid map take the plain path below, unchanged.
    const plan = planExpressionTracks(tracks, wire, midi.clips as MidiClip[])
    if ('reason' in plan) return { ok: false, reason: plan.reason }
    for (const [trackId, events] of plan.planned) pushExpressionEvents(ctx, wire.get(trackId) as number, events, plan.channelAt.get(trackId) as Map<number, number>)
    for (const c of midi.clips as MidiClip[]) {
      const track = wire.get(c.trackId)
      if (track === undefined) continue
      if (!plan.planned.has(c.trackId)) pushPlainNotes(ctx, c, track)
      const bad = pushClipEvents(ctx, c, track)
      if (bad) return { ok: false, reason: bad }
    }
  } catch (e) { return { ok: false, reason: (e as Error).message } }
  if (rows.length > MAX_OFFLINE_SCORE) return { ok: false, reason: `more than ${MAX_OFFLINE_SCORE} MIDI events in the range` }
  // Same render sample: note-offs, then controllers, then note-ons; then original time (chased pre-range controllers stay in order).
  rows.sort((a, b) => a.e.sample - b.e.sample || a.order - b.order || a.at - b.at)
  const score = rows.map((r, i) => ({ ...r.e, eventId: i }))
  return { ok: true, value: { tracks: out.filter((t) => wire.has(t.id)), score } }
}
