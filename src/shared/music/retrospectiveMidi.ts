/** Retrospective MIDI record, phase 1: pure model + capture command. No devices, disk, clocks or UI.
 * Threads: control/renderer only. The native real-time ring (separate lane) feeds `push` with timeline-sample
 * packets; nothing here runs on the audio thread. Rings live in RAM only: callers must `clearAll()` on lock and quit,
 * and nothing is persisted unless the user captures a phrase into a clip (then the normal project save path applies).
 */
import { isMusicId, isSample } from './check'
import { buildMidiTake, validateRecordedMidiPacket, type MidiTakeBuild, type RecordedMidiPacket } from './midiRecording'
import type { TempoMap } from './timebase'

/** Per-track packet ring bound. At ~150 packets/s of dense playing plus controllers this is minutes of history. */
export const RETRO_RING_PACKETS = 8192
/** Maximum tracks kept; only armed or selected tracks get a ring. */
export const RETRO_MAX_TRACKS = 64
/** Packets older than this many seconds (before the newest) are dropped. */
export const RETRO_MAX_AGE_SECONDS = 600
/** A silence longer than this (seconds) ends a phrase when walking back from the newest packet. */
export const RETRO_DEFAULT_GAP_SECONDS = 2

/** Undo label of the single undo step a capture creates. */
export const RETRO_CAPTURE_UNDO_LABEL = 'Capture MIDI'
/** Command descriptor; registration in the shared command registry is done by the owning lane. */
export const RETRO_CAPTURE_COMMAND = { id: 'music.captureMidi', label: 'Capture MIDI', undoLabel: RETRO_CAPTURE_UNDO_LABEL } as const

const kindOf = (p: RecordedMidiPacket): number => p.bytes[0] & 0xf0
const isNoteOn = (p: RecordedMidiPacket): boolean => kindOf(p) === 0x90 && p.bytes[2] > 0
const isNoteOff = (p: RecordedMidiPacket): boolean => kindOf(p) === 0x80 || (kindOf(p) === 0x90 && p.bytes[2] === 0)

/** One bounded RAM ring for one track. Samples are timeline samples and must not go backwards. */
export class RetrospectiveMidiRing {
  private packets: RecordedMidiPacket[] = []
  private head = 0
  private readonly maxAgeSamples: number
  readonly trackId: string
  readonly sampleRate: number
  readonly capacity: number

  constructor(trackId: string, sampleRate: number, capacity = RETRO_RING_PACKETS) {
    this.trackId = trackId; this.sampleRate = sampleRate; this.capacity = capacity
    if (!isMusicId(trackId)) throw new Error('Invalid track id for MIDI ring')
    if (!Number.isFinite(sampleRate) || sampleRate < 8000 || sampleRate > 384000) throw new Error('Invalid sample rate for MIDI ring')
    if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 1_000_000) throw new Error('Invalid MIDI ring capacity')
    this.maxAgeSamples = Math.round(RETRO_MAX_AGE_SECONDS * sampleRate)
  }

  get length(): number { return this.packets.length - this.head }

  /** Returns false (packet ignored) for SysEx, malformed packets, or a sample earlier than the newest one (locate/loop wrap:
   * the caller should `clear()` on a locate so phrases never straddle a time jump). */
  push(packet: RecordedMidiPacket): boolean {
    try { validateRecordedMidiPacket(packet) } catch { return false }
    if (packet.bytes[0] === 0xf0) return false
    const last = this.packets[this.packets.length - 1]
    if (last && packet.sample < last.sample) return false
    this.packets.push({ sample: packet.sample, inputId: packet.inputId, bytes: [...packet.bytes] })
    this.trim()
    return true
  }

  private trim(): void {
    const newest = this.packets[this.packets.length - 1].sample
    while (this.length > this.capacity || (this.length > 0 && newest - this.packets[this.head].sample > this.maxAgeSamples)) this.head++
    if (this.head > 1024 && this.head * 2 > this.packets.length) { this.packets = this.packets.slice(this.head); this.head = 0 }
  }

  /** Copy of the retained packets, oldest first. */
  snapshot(): RecordedMidiPacket[] { return this.packets.slice(this.head) }

  clear(): void { this.packets = []; this.head = 0 }
}

/** All rings for the session. Only armed/selected tracks keep history; others are cleared at once. */
export class RetrospectiveMidiRings {
  private rings = new Map<string, RetrospectiveMidiRing>()
  readonly sampleRate: number
  constructor(sampleRate: number) { this.sampleRate = sampleRate }

  /** Replace the tracked set. Rings of tracks that left the set are cleared (RAM released), new ones start empty. */
  setTracks(trackIds: readonly string[]): void {
    const next = new Set(trackIds.filter(isMusicId).slice(0, RETRO_MAX_TRACKS))
    for (const [id, ring] of this.rings) if (!next.has(id)) { ring.clear(); this.rings.delete(id) }
    for (const id of next) if (!this.rings.has(id)) this.rings.set(id, new RetrospectiveMidiRing(id, this.sampleRate))
  }

  push(trackId: string, packet: RecordedMidiPacket): boolean { return this.rings.get(trackId)?.push(packet) ?? false }
  ring(trackId: string): RetrospectiveMidiRing | undefined { return this.rings.get(trackId) }
  /** Call on profile lock, project close and quit. */
  clearAll(): void { for (const r of this.rings.values()) r.clear(); this.rings.clear() }
  get trackCount(): number { return this.rings.size }
}

export interface RetroCaptureOptions {
  clipId: string
  trackId: string
  /** Seconds of silence that end a phrase; default RETRO_DEFAULT_GAP_SECONDS. */
  gapSeconds?: number
  /** Timeline sample "now" (playhead/clock). Notes still held are closed here; defaults to just after the newest packet. */
  nowSample?: number
  /** 'performed' keeps the timeline position the notes were played at (transport rolling, tempo-aware via the tempo map).
   * `{ atSample }` moves the phrase so it starts there (transport stopped: place at the playhead). */
  placement?: 'performed' | { atSample: number }
}

export type RetroCapture = { ok: true; take: Extract<MidiTakeBuild, { ok: true }>; undoLabel: string; packetCount: number } | { ok: false; error: string }

/** First packet index of the newest phrase: walk back while the gap to the following packet stays within `gapSamples`. */
function phraseStart(packets: readonly RecordedMidiPacket[], gapSamples: number): number {
  let i = packets.length - 1
  while (i > 0 && packets[i].sample - packets[i - 1].sample <= gapSamples) i--
  return i
}

/** Turn the newest phrase of the ring into a clip. Pure: the ring is not modified, so a failed or repeated capture loses nothing.
 * The caller applies the returned clip as ONE undo step labelled `undoLabel`. */
export function captureRetrospectiveMidi(ring: RetrospectiveMidiRing, tempo: TempoMap, options: RetroCaptureOptions): RetroCapture {
  try {
    if (options.trackId !== ring.trackId) return { ok: false, error: 'Capture track does not match the ring' }
    const all = ring.snapshot()
    const gap = Math.round((options.gapSeconds ?? RETRO_DEFAULT_GAP_SECONDS) * ring.sampleRate)
    if (!Number.isSafeInteger(gap) || gap < 0) return { ok: false, error: 'Invalid phrase gap' }
    // Phrases are built from notes; a lone controller move or stray note-off is not a phrase.
    const notesOnly = all.filter(p => isNoteOn(p) || isNoteOff(p))
    if (!notesOnly.some(isNoteOn)) return { ok: false, error: 'Nothing to capture: no recent notes' }
    const first = phraseStart(notesOnly, gap)
    // Skip leading note-offs belonging to earlier notes so the first note starts the phrase.
    let from = first
    while (from < notesOnly.length && !isNoteOn(notesOnly[from])) from++
    const startSample = notesOnly[from].sample
    const lastSample = notesOnly[notesOnly.length - 1].sample
    const nowSample = options.nowSample ?? lastSample + 1
    if (!isSample(nowSample) || nowSample < lastSample) return { ok: false, error: 'Invalid capture time' }
    const endSample = Math.max(lastSample + 1, startSample + 1, nowSample > lastSample + gap ? lastSample + 1 : nowSample)
    // Include controllers played inside the phrase (sustain, bend, mod wheel) but not earlier ones.
    const phrase = all.filter(p => p.sample >= startSample && p.sample <= lastSample)
    let shift = 0
    if (options.placement && options.placement !== 'performed') {
      if (!isSample(options.placement.atSample)) return { ok: false, error: 'Invalid placement position' }
      shift = options.placement.atSample - startSample
    }
    const moved = phrase.map(p => ({ ...p, sample: p.sample + shift }))
    const take = buildMidiTake(moved, { clipId: options.clipId, trackId: options.trackId, startSample: startSample + shift, endSample: endSample + shift, endReason: 'stop' }, tempo)
    if (!take.ok) return take
    if (take.clip.notes.length === 0) return { ok: false, error: 'Nothing to capture: no complete notes' }
    return { ok: true, take, undoLabel: RETRO_CAPTURE_UNDO_LABEL, packetCount: moved.length }
  } catch (error) { return { ok: false, error: (error as Error).message } }
}
