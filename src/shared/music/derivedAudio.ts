// Derived audio (DAW-C12): reverse, consolidate and bounce. Pure and Electron-free. A plan says WHAT the offline renderer (DAW-B8)
// must render and which project commands follow once the new audio exists as a music source. Originals are never changed:
//  - reverse:     the clip's raw audio (no gain, no fades) rendered and reversed in time; replaces the clip in ONE undo step. The clip's
//                 gain stays as data and its fades swap sides (fade-in becomes fade-out), so the result sounds like the old clip played backwards.
//  - consolidate: the chosen clips of ONE track rendered as heard on that track WITHOUT the track's own gain, pan or inserts (those still
//                 apply afterwards), clip gain and fades baked in; replaces them with one clip.
//  - bounce:      the chosen clips of one track rendered THROUGH the track (its gain, pan, polarity and inserts, not its sends or the
//                 master) onto a NEW track; the original clips and track stay. The new track has neutral gain and pan.
// The old clips' sources stay in the project (undo restores everything; the source list is pruned only by the user).
import type { MusicClip, MusicCommand, MusicSection, MusicTrack } from './model'
import type { MusicSource } from './sources'
import { readEnvelope } from './clipEnvelope'
import type { InstrumentScore } from './instrumentScore'

export type DerivedOp = 'reverse' | 'consolidate' | 'bounce'

export interface DerivedPlan {
  op: DerivedOp
  /** The section the offline renderer loads: only the chosen clips on one neutral (or, for bounce, the real) track. */
  renderSection: MusicSection
  startSample: number
  lengthSamples: number
  trackId: string
  clipIds: string[]
  /** Name for the new source and clip. */
  name: string
  /** Instrument bounce/freeze (DAW-D9 cp7): the MIDI score the offline renderer plays; absent for audio plans. */
  instruments?: InstrumentScore
  /** Freeze: this instrument track is muted in the same undo step as the new audio is added. */
  muteTrackId?: string
}

export type DerivedPlanResult = { ok: true; plan: DerivedPlan } | { ok: false; reason: string }

/** Longest audio that is reversed (the reversal holds the audio in memory; nothing is written in plain form for protected profiles). */
export const MAX_REVERSE_SECONDS = 300

const fail = (reason: string): { ok: false; reason: string } => ({ ok: false, reason })

export function planDerived(section: MusicSection, op: DerivedOp, clipIds: readonly string[]): DerivedPlanResult {
  const ids = [...new Set(clipIds)]
  if (ids.length < 1) return fail('Select a clip first.')
  if (op === 'reverse' && ids.length !== 1) return fail('Reverse works on one clip at a time.')
  let track: MusicTrack | undefined
  const picked: MusicClip[] = []
  for (const id of ids) {
    const t = section.tracks.find((x) => (x.clips ?? []).some((c) => c.id === id))
    if (!t) return fail('A selected clip no longer exists.')
    if (track && track.id !== t.id) return fail('Select clips from one track.')
    track = t
    picked.push((t.clips ?? []).find((c) => c.id === id)!)
  }
  if (!track || track.type !== 'audio') return fail('Only clips on audio tracks can be turned into new audio.')
  for (const c of picked) {
    if (!Number.isSafeInteger(c.length) || c.length < 1 || !Number.isSafeInteger(c.start) || c.start < 0) return fail('A selected clip has no length.')
    if (c.media.kind === 'music' && !(section.sources ?? []).some((s) => s.id === c.media.id)) return fail('A selected clip uses audio that is not in the project.')
  }
  const startSample = Math.min(...picked.map((c) => c.start))
  const endSample = Math.max(...picked.map((c) => c.start + c.length))
  const lengthSamples = endSample - startSample
  if (op === 'reverse' && lengthSamples > MAX_REVERSE_SECONDS * section.sampleRate) return fail(`Clips longer than ${MAX_REVERSE_SECONDS / 60} minutes cannot be reversed. Split the clip first.`)
  const neutral = op !== 'bounce'
  // A reversed clip is rendered without its gain, fades and gain envelope (they are applied again at playback, mirrored).
  const clips: MusicClip[] = picked.map((c) => {
    if (op !== 'reverse') return { ...c }
    const { gainEnv: _env, ...plain } = c
    return { ...plain, gainDb: 0, fadeIn: 0, fadeOut: 0 }
  })
  const rt: MusicTrack = neutral
    ? { id: track.id, type: 'audio', name: track.name, gainDb: 0, pan: 0, mute: false, solo: false, clips }
    : { id: track.id, type: 'audio', name: track.name, gainDb: track.gainDb, pan: track.pan, mute: false, solo: false, invert: track.invert, ...(track.inserts ? { inserts: track.inserts } : {}), clips }
  const { loop: _l, punch: _p, takes: _t, takeLanes: _tl, comps: _c, ...rest } = section
  const rs: MusicSection = { ...rest, tracks: [rt], master: { gainDb: 0, ...(!neutral && typeof section.master.panLawDb === 'number' ? { panLawDb: section.master.panLawDb } : {}) }, markers: [] }
  const label = op === 'reverse' ? 'Reversed' : op === 'consolidate' ? 'Consolidated' : 'Bounce'
  return { ok: true, plan: { op, renderSection: rs, startSample, lengthSamples, trackId: track.id, clipIds: ids, name: `${label} ${track.name}`.slice(0, 200) } }
}

export interface MadeAudio {
  source: MusicSource
  clipId: string
  /** Bounce only: the new track. */
  newTrackId?: string
}

/** The project commands once the new audio exists: ONE batch, so ONE undo step. Nothing is applied here. */
export function derivedCommands(section: MusicSection, plan: DerivedPlan, made: MadeAudio): MusicCommand | { reason: string } {
  const old = plan.clipIds.map((id) => section.tracks.flatMap((t) => t.clips ?? []).find((c) => c.id === id))
  if (old.some((c) => !c)) return { reason: 'The clips changed while the audio was being made. Nothing was changed.' }
  const first = old[0]!
  const media = { kind: 'music' as const, id: made.source.id }
  const length = plan.lengthSamples
  const commands: MusicCommand[] = []
  if (plan.op === 'bounce') {
    if (!made.newTrackId) return { reason: 'A bounce needs a new track.' }
    commands.push({ op: 'addTrack', id: made.newTrackId, name: plan.name })
    commands.push({ op: 'addClip', trackId: made.newTrackId, source: made.source, clip: { id: made.clipId, media, sourceStart: 0, length, start: plan.startSample, anchor: 'absolute' } })
    if (plan.muteTrackId) {
      commands.push({ op: 'setTrack', id: plan.muteTrackId, mute: true })
      commands.push({ op: 'setFrozen', id: plan.muteTrackId, frozen: { audioTrackId: made.newTrackId, clipId: made.clipId } })
    }
    return { op: 'batch', label: plan.muteTrackId ? 'Freeze track' : 'Bounce', commands }
  }
  for (const id of plan.clipIds) commands.push({ op: 'removeClip', id })
  // MX-3: a lone clip that fills the reversed range keeps its gain envelope, mirrored in time; otherwise there is no envelope.
  const env = old.length === 1 && first.length === length ? readEnvelope(first.gainEnv, first.length) : undefined
  const mirrored = env ? [...env].reverse().map((p) => ({ at: length - p.at, db: p.db })) : undefined
  const clip = plan.op === 'reverse'
    ? { id: made.clipId, media, sourceStart: 0, length, start: plan.startSample, anchor: first!.anchor, gainDb: first!.gainDb, fadeIn: first!.fadeOut, fadeOut: first!.fadeIn }
    : { id: made.clipId, media, sourceStart: 0, length, start: plan.startSample, anchor: 'absolute' as const }
  commands.push({ op: 'addClip', trackId: plan.trackId, source: made.source, clip })
  if (plan.op === 'reverse' && mirrored) commands.push({ op: 'setClipEnvelope', id: made.clipId, points: mirrored })
  return { op: 'batch', label: plan.op === 'reverse' ? 'Reverse clip' : 'Consolidate clips', commands }
}

/**
 * DAW-D16: Unfreeze. ONE batch (one undo step): the stand-in audio track goes, the frozen mark is cleared and the instrument
 * track sounds again. The MIDI, preset and track were never touched, so the section equals the one before Freeze.
 */
export function unfreezeCommands(section: MusicSection, trackId: string): MusicCommand | { reason: string } {
  const track = section.tracks.find((t) => t.id === trackId)
  if (!track?.frozen) return { reason: 'The track is not frozen.' }
  const commands: MusicCommand[] = []
  if (section.tracks.some((t) => t.id === track.frozen!.audioTrackId && t.type === 'audio')) commands.push({ op: 'removeTrack', id: track.frozen.audioTrackId })
  commands.push({ op: 'setFrozen', id: trackId, frozen: null }, { op: 'setTrack', id: trackId, mute: false })
  return { op: 'batch', label: 'Unfreeze track', commands }
}

/**
 * Reverses a WAV in time, frame by frame (channels stay in order). Works on any PCM or float WAV whose layout the renderer wrote
 * (`fmt ` then optionally `fact` then `data`). Returns a new buffer; the input is not changed.
 */
export function reverseWav(wav: Uint8Array): Uint8Array {
  const dv = new DataView(wav.buffer, wav.byteOffset, wav.byteLength)
  if (wav.length < 44 || String.fromCharCode(...wav.subarray(0, 4)) !== 'RIFF') throw new Error('Not a WAV file.')
  const blockAlign = dv.getUint16(32, true)
  let at = 12
  let dataAt = -1
  let dataLen = 0
  while (at + 8 <= wav.length) {
    const id = String.fromCharCode(...wav.subarray(at, at + 4))
    const len = dv.getUint32(at + 4, true)
    if (id === 'data') {
      dataAt = at + 8
      dataLen = Math.min(len, wav.length - dataAt)
      break
    }
    at += 8 + len + (len & 1)
  }
  if (dataAt < 0 || blockAlign < 1) throw new Error('The WAV has no audio data.')
  const frames = Math.floor(dataLen / blockAlign)
  const out = new Uint8Array(wav.length)
  out.set(wav.subarray(0, dataAt))
  for (let f = 0; f < frames; f++) out.set(wav.subarray(dataAt + f * blockAlign, dataAt + (f + 1) * blockAlign), dataAt + (frames - 1 - f) * blockAlign)
  out.set(wav.subarray(dataAt + frames * blockAlign), dataAt + frames * blockAlign)
  return out
}
