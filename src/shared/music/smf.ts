/**
 * DAW-D15: bounded Standard MIDI File (SMF) parser and writer. Pure bytes <-> plain data, no file IO, no ids, no UI.
 * The caller (jobs/dialogs, protected import policy) owns reading and writing the bytes; protected sources never pass
 * through here as plaintext on disk.
 *
 * Contract:
 *  - Formats 0 and 1 are supported. Format 2 and SMPTE (frame based) division are refused with an explicit message.
 *  - Ticks are rescaled from the file's PPQ to the project's 480 per quarter (rounded to nearest, notes keep >= 1 tick).
 *  - Nothing is dropped silently: every skipped or altered item produces a line in `warnings`.
 *  - Hostile input is bounded: file size, track count, event counts (MIDI_DATA_CAPS), SysEx bytes, tick range, varlen width.
 *  - Writer: format 1, track 0 = tempo/signature map; ramps are written as steps (warned); same-tick order is off, control, on.
 */
import { MIDI_DATA_CAPS, type MidiControl } from './midi'
import { MAX_BPM, MAX_TICKS, MIN_BPM, TICKS_PER_QUARTER, type SigEvent, type TempoEvent } from './timebase'

export const SMF_CAPS = { bytes: 16 * 1024 * 1024, tracks: 256, nameChars: 128, warnings: 50 } as const

export class SmfError extends Error {}
const fail = (m: string): never => { throw new SmfError(m) }

// Explicit shapes: Omit<> over the index-signature MidiNote/MidiControl would collapse to {}.
export interface SmfNote { tick: number; duration: number; channel: number; pitch: number; velocity: number; releaseVelocity?: number }
export interface SmfControl { tick: number; channel: number; type: MidiControl['type']; number?: number; value?: number; data?: number[] }
export interface SmfTrack { name: string; notes: SmfNote[]; events: SmfControl[] }
export interface SmfData { tempo: TempoEvent[]; sig: SigEvent[]; tracks: SmfTrack[] }
export interface SmfImport extends SmfData { format: 0 | 1; sourcePpq: number; warnings: string[] }

class Warnings {
  readonly list: string[] = []
  private extra = 0
  add(m: string): void { if (this.list.length < SMF_CAPS.warnings) this.list.push(m); else this.extra++ }
  done(): string[] { return this.extra ? [...this.list, `${this.extra} more warnings not shown`] : this.list }
}

const u16 = (b: Uint8Array, o: number): number => (b[o] << 8) | b[o + 1]
const u32 = (b: Uint8Array, o: number): number => ((b[o] * 2 ** 24) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3])
const tag = (b: Uint8Array, o: number): string => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3])
const hex = (n: number): string => `0x${n.toString(16).toUpperCase().padStart(2, '0')}`

interface RawEvent { tick: number; kind: 'on' | 'off' | 'ctl'; ctl?: SmfControl; channel: number; pitch: number; velocity: number }

interface SmfHeader { base: number; hdrLen: number; format: 0 | 1; ntrk: number; division: number }

function readHeader(bytes: Uint8Array): SmfHeader {
  if (!(bytes instanceof Uint8Array)) fail('MIDI file data must be bytes')
  if (bytes.length > SMF_CAPS.bytes) fail(`MIDI file is larger than the ${SMF_CAPS.bytes / 1048576} MB limit`)
  if (bytes.length < 14) fail('Not a MIDI file: too short')
  // RMID wrapper (RIFF....RMIDdata<len>) carries a plain SMF; accept it explicitly instead of failing obscurely.
  let base = 0
  if (tag(bytes, 0) === 'RIFF' && bytes.length > 20 && tag(bytes, 8) === 'RMID' && tag(bytes, 12) === 'data') base = 20
  if (tag(bytes, base) !== 'MThd') fail('Not a standard MIDI file: missing MThd header')
  const hdrLen = u32(bytes, base + 4)
  if (hdrLen < 6 || base + 8 + hdrLen > bytes.length) fail('MIDI header is truncated or invalid')
  const format = u16(bytes, base + 8), ntrk = u16(bytes, base + 10), division = u16(bytes, base + 12)
  if (format === 2) fail('MIDI format 2 (independent sequences) is not supported; convert it to format 0 or 1')
  if (format !== 0 && format !== 1) fail(`Unknown MIDI format ${format}`)
  if (division & 0x8000) fail('SMPTE time division MIDI files are not supported; only ticks per quarter note files can be imported')
  if (division === 0) fail('MIDI time division is zero')
  if (ntrk === 0) fail('MIDI file declares no tracks')
  if (ntrk > SMF_CAPS.tracks) fail(`MIDI file has ${ntrk} tracks; the limit is ${SMF_CAPS.tracks}`)
  if (format === 0 && ntrk !== 1) fail('MIDI format 0 must contain exactly one track')
  return { base, hdrLen, format: format as 0 | 1, ntrk, division }
}

interface SigRaw { tick: number; num: number; den: number }

/** Shared state for one parse: warnings, tick scaling, collected maps and the running SysEx byte total. */
interface ParseCtx {
  bytes: Uint8Array
  format: 0 | 1
  w: Warnings
  toTick: (t: number) => number
  ignore: (k: string) => void
  tempo: TempoEvent[]
  sigRaw: SigRaw[]
  totalSysex: number
}

function channelControl(kind: number, tick: number, ch: number, a: number, b: number): SmfControl {
  switch (kind) {
    case 0xb: return { tick, channel: ch, type: 'cc', number: a, value: b }
    case 0xa: return { tick, channel: ch, type: 'polyPressure', number: a, value: b }
    case 0xc: return { tick, channel: ch, type: 'program', value: a }
    case 0xd: return { tick, channel: ch, type: 'channelPressure', value: a }
    default: return { tick, channel: ch, type: 'pitchBend', value: a | (b << 7) }
  }
}

/** Reads the events of one MTrk body into `raw`. Position/time state lives here so each event kind is its own method. */
class TrackReader {
  readonly raw: RawEvent[] = []
  name = ''
  ended = false
  private abs = 0
  private running = -1
  private readonly ctx: ParseCtx
  private i: number
  private readonly end: number
  private readonly label: string
  private readonly trackNo: number
  constructor(ctx: ParseCtx, i: number, end: number, label: string, trackNo: number) {
    this.ctx = ctx; this.i = i; this.end = end; this.label = label; this.trackNo = trackNo
  }

  private readVar(): number {
    let v = 0
    for (let n = 0; n < 4; n++) {
      if (this.i >= this.end) fail(`${this.label}: truncated delta time`)
      const b = this.ctx.bytes[this.i++]
      v = v * 128 + (b & 0x7f)
      if (!(b & 0x80)) return v
    }
    return fail(`${this.label}: variable length value longer than 4 bytes`)
  }

  run(): void {
    while (this.i < this.end && !this.ended) {
      this.abs += this.readVar()
      if (this.abs > 2 ** 40) fail(`${this.label}: event time out of range`)
      if (this.i >= this.end) fail(`${this.label}: truncated event`)
      this.event()
      if (this.raw.length > MIDI_DATA_CAPS.events) fail('MIDI file has more events than the supported limit')
    }
  }

  private event(): void {
    let status = this.ctx.bytes[this.i]
    if (status < 0x80) {
      if (this.running < 0) fail(`${this.label}: data byte without a status byte`)
      status = this.running
    } else { this.i++; if (status < 0xf0) this.running = status }
    if (status === 0xff) this.meta()
    else if (status === 0xf0 || status === 0xf7) this.sysex(status)
    else if (status >= 0xf1) fail(`${this.label}: unsupported system message ${hex(status)}`)
    else this.channel(status)
  }

  private meta(): void {
    const { bytes, ignore } = this.ctx
    if (this.i >= this.end) fail(`${this.label}: truncated meta event`)
    const type = bytes[this.i++], mlen = this.readVar()
    if (this.i + mlen > this.end) fail(`${this.label}: meta event runs past the end of the track`)
    const d = bytes.subarray(this.i, this.i + mlen)
    this.i += mlen
    if (type === 0x2f) this.ended = true
    else if (type === 0x03) {
      if (!this.name && this.abs === 0) this.name = new TextDecoder('utf-8').decode(d).replace(/\0+$/, '').slice(0, SMF_CAPS.nameChars)
      else ignore('extra track name')
    } else if (type === 0x51) this.tempoEvent(d)
    else if (type === 0x58) this.signatureEvent(d)
    else ignore(`meta ${hex(type)}`)
  }

  private tempoEvent(d: Uint8Array): void {
    const { w, ignore, toTick, tempo, format } = this.ctx
    if (d.length !== 3) { w.add(`${this.label}: malformed tempo event ignored`); return }
    // microsecond quantization: round to 4 decimals so 90 bpm does not come back as 89.99995
    const bpm = Math.round(60_000_000 / ((d[0] << 16) | (d[1] << 8) | d[2]) * 1e4) / 1e4
    if (!Number.isFinite(bpm) || bpm < MIN_BPM || bpm > MAX_BPM) { w.add(`${this.label}: tempo ${Number.isFinite(bpm) ? bpm.toFixed(1) : 'invalid'} bpm outside ${MIN_BPM}-${MAX_BPM}, ignored`); return }
    if (format === 1 && this.trackNo > 0) ignore('tempo outside the first track')
    if (tempo.length >= MIDI_DATA_CAPS.events) fail('MIDI file has more tempo changes than the supported limit')
    tempo.push({ tick: toTick(this.abs), bpm })
  }

  private signatureEvent(d: Uint8Array): void {
    const { w, toTick, sigRaw } = this.ctx
    if (d.length < 2 || d[1] > 5 || d[0] < 1) { w.add(`${this.label}: malformed time signature ignored`); return }
    if (sigRaw.length >= MIDI_DATA_CAPS.events) fail('MIDI file has more time signature changes than the supported limit')
    sigRaw.push({ tick: toTick(this.abs), num: d[0], den: 2 ** d[1] })
  }

  private sysex(status: number): void {
    const { bytes, ignore, toTick } = this.ctx
    const slen = this.readVar()
    if (this.i + slen > this.end) fail(`${this.label}: SysEx runs past the end of the track`)
    let data = Array.from(bytes.subarray(this.i, this.i + slen))
    this.i += slen
    this.running = -1
    if (status === 0xf7) { ignore('SysEx continuation / escape'); return }
    if (data[data.length - 1] === 0xf7) data = data.slice(0, -1)
    else { ignore('unterminated (multi-packet) SysEx'); return }
    if (data.some((b) => b > 127) || data.length > MIDI_DATA_CAPS.sysexBytes) { ignore('invalid or oversized SysEx'); return }
    this.ctx.totalSysex += data.length
    if (this.ctx.totalSysex > MIDI_DATA_CAPS.totalSysexBytes) fail('MIDI file SysEx data exceeds the limit')
    this.raw.push({ tick: toTick(this.abs), kind: 'ctl', channel: 0, pitch: 0, velocity: 0, ctl: { tick: 0, channel: 0, type: 'sysex', data } })
  }

  private channel(status: number): void {
    const bytes = this.ctx.bytes
    const ch = status & 15, kind = status >> 4
    const need = kind === 0xc || kind === 0xd ? 1 : 2
    if (this.i + need > this.end) fail(`${this.label}: truncated channel event`)
    const a = bytes[this.i], b = need === 2 ? bytes[this.i + 1] : 0
    this.i += need
    if (a > 127 || b > 127) fail(`${this.label}: invalid MIDI data byte`)
    const tick = this.ctx.toTick(this.abs)
    if (kind === 0x9 && b > 0) this.raw.push({ tick, kind: 'on', channel: ch, pitch: a, velocity: b })
    else if (kind === 0x8 || kind === 0x9) this.raw.push({ tick, kind: 'off', channel: ch, pitch: a, velocity: kind === 0x8 ? b : 0 })
    else this.raw.push({ tick, kind: 'ctl', channel: ch, pitch: 0, velocity: 0, ctl: channelControl(kind, tick, ch, a, b) })
  }
}

/** Pair note on/off (FIFO per channel+pitch), then collect controls. */
function pairNotes(raw: RawEvent[], ctx: ParseCtx, label: string): { notes: SmfNote[]; events: SmfControl[] } {
  const open = new Map<number, RawEvent[]>()
  const notes: SmfNote[] = []
  const events: SmfControl[] = []
  let dangling = 0
  for (const e of raw) {
    const key = e.channel * 128 + e.pitch
    if (e.kind === 'on') { const q = open.get(key) ?? []; q.push(e); open.set(key, q) }
    else if (e.kind === 'off') {
      const on = open.get(key)?.shift()
      if (!on) { ctx.ignore('note-off without note-on'); continue }
      const n: SmfNote = { tick: on.tick, duration: Math.max(1, e.tick - on.tick), channel: e.channel, pitch: e.pitch, velocity: on.velocity }
      if (e.velocity > 0) n.releaseVelocity = e.velocity
      notes.push(n)
    } else events.push({ ...e.ctl!, tick: e.tick })
  }
  const last = raw.length ? raw[raw.length - 1].tick : 0
  for (const q of open.values()) for (const on of q) {
    dangling++
    notes.push({ tick: on.tick, duration: Math.max(1, last - on.tick, TICKS_PER_QUARTER / 4), channel: on.channel, pitch: on.pitch, velocity: on.velocity })
  }
  if (dangling) ctx.w.add(`${label}: ${dangling} note(s) never released; they were closed at the end of the track`)
  return { notes, events }
}

/** Tempo map: later event at the same tick wins; first event must sit at tick 0. */
function buildTempoMap(tempo: TempoEvent[], w: Warnings): TempoEvent[] {
  tempo.sort((a, b) => a.tick - b.tick)
  const tm: TempoEvent[] = []
  for (const t of tempo) { if (tm.length && tm[tm.length - 1].tick === t.tick) tm[tm.length - 1] = t; else tm.push(t) }
  if (!tm.length) { tm.push({ tick: 0, bpm: 120 }); w.add('No tempo in the file; 120 bpm assumed (the MIDI default)') }
  else if (tm[0].tick !== 0) { tm.unshift({ tick: 0, bpm: tm[0].bpm }); w.add('First tempo was not at the start; it was extended back to tick 0') }
  return tm
}

/** Signatures: convert absolute ticks to bars (snapping a mid-bar change to the next bar, warned). */
function buildSignatures(sigRaw: SigRaw[], w: Warnings): SigEvent[] {
  sigRaw.sort((a, b) => a.tick - b.tick)
  const sig: SigEvent[] = []
  let cur = { num: 4, den: 4 }, curTick = 0, curBar = 1
  for (const s of sigRaw) {
    const perBar = cur.num * (TICKS_PER_QUARTER * 4 / cur.den)
    const elapsed = s.tick - curTick
    let bar = curBar + Math.floor(elapsed / perBar)
    if (elapsed % perBar) { bar++; w.add(`Time signature ${s.num}/${s.den} began mid-bar; moved to the next bar line`) }
    if (s.tick === 0 && !sig.length) bar = 1
    if (s.num > 64) { w.add(`Time signature ${s.num}/${s.den} is outside the supported range, ignored`); continue }
    if (sig.length && sig[sig.length - 1].bar === bar) sig[sig.length - 1] = { bar, num: s.num, den: s.den }
    else sig.push({ bar, num: s.num, den: s.den })
    curTick += (bar - curBar) * perBar // tick of the new bar line (not the raw event tick when snapped)
    cur = { num: s.num, den: s.den }; curBar = bar
  }
  if (!sig.length || sig[0].bar !== 1) sig.unshift({ bar: 1, num: 4, den: 4 })
  return sig
}

const printable = (id: string): string => id.replace(/[^\x20-\x7e]/g, '?')

/** Reads one MTrk body; a hostile/damaged body keeps what was readable (warned) unless nothing at all was read yet. */
function readTrack(ctx: ParseCtx, pos: number, end: number, label: string, trackNo: number, firstTrack: boolean): TrackReader {
  const rd = new TrackReader(ctx, pos, end, label, trackNo)
  try {
    rd.run()
  } catch (e) {
    if (!(e instanceof SmfError) || firstTrack && !rd.raw.length) throw e
    ctx.w.add(`${e.message}; events after that point in this track were not imported`)
  }
  if (!rd.ended) ctx.w.add(`${label}: missing end-of-track marker`)
  return rd
}

export function parseSmf(bytes: Uint8Array): SmfImport {
  const { base, hdrLen, format, ntrk, division } = readHeader(bytes)
  const w = new Warnings()
  const scale = TICKS_PER_QUARTER / division
  const ignored = new Map<string, number>()
  const ctx: ParseCtx = {
    bytes, format, w, tempo: [], sigRaw: [], totalSysex: 0,
    toTick: (t) => {
      const r = Math.round(t * scale)
      if (r > MAX_TICKS) fail('MIDI file is longer than the supported range')
      return r
    },
    ignore: (k) => { ignored.set(k, (ignored.get(k) ?? 0) + 1) },
  }
  const tracks: SmfTrack[] = []
  let totalNotes = 0, totalEvents = 0

  let pos = base + 8 + hdrLen
  let trackNo = 0
  while (trackNo < ntrk) {
    if (pos + 8 > bytes.length) { w.add(`Header declares ${ntrk} tracks but the file ends after ${trackNo}`); break }
    const id = tag(bytes, pos), len = u32(bytes, pos + 4)
    pos += 8
    if (id !== 'MTrk') { // unknown chunks must be skipped per the spec
      if (pos + len > bytes.length) fail(`Truncated "${printable(id)}" chunk`)
      w.add(`Skipped unknown chunk "${printable(id)}" (${len} bytes)`)
      pos += len; continue
    }
    let end = pos + len
    if (end > bytes.length) { w.add(`Track ${trackNo + 1} is truncated; the readable part was imported`); end = bytes.length }
    const label = `Track ${trackNo + 1}`
    const rd = readTrack(ctx, pos, end, label, trackNo, trackNo === 0 && tracks.length === 0)
    pos = Math.min(pos + len, bytes.length)

    const { notes, events } = pairNotes(rd.raw, ctx, label)
    totalNotes += notes.length; totalEvents += events.length
    if (totalNotes > MIDI_DATA_CAPS.notes || totalEvents > MIDI_DATA_CAPS.events) fail('MIDI file has more notes or events than the supported limit')
    notes.sort((a, b) => a.tick - b.tick || a.pitch - b.pitch)
    tracks.push({ name: rd.name, notes, events })
    trackNo++
  }
  if (tracks.length === 0) fail('MIDI file contains no readable tracks')

  const tm = buildTempoMap(ctx.tempo, w)
  const sig = buildSignatures(ctx.sigRaw, w)
  for (const [k, n] of ignored) w.add(`Ignored ${n} ${k} event(s): not supported yet`)
  return { format, sourcePpq: division, tempo: tm, sig, tracks, warnings: w.done() }
}

// ---------------------------------------------------------------- writer

class Out {
  private buf: number[] = []
  get length(): number { return this.buf.length }
  u8(...v: number[]): void { for (const b of v) this.buf.push(b & 0xff) }
  u16(v: number): void { this.u8(v >> 8, v) }
  u32(v: number): void { this.u8(v >>> 24, v >>> 16, v >>> 8, v) }
  varlen(v: number): void {
    const parts = [v & 0x7f]
    for (v = Math.floor(v / 128); v > 0; v = Math.floor(v / 128)) parts.unshift((v & 0x7f) | 0x80)
    this.u8(...parts)
  }
  bytes(v: ArrayLike<number>): void { for (let i = 0; i < v.length; i++) this.buf.push(v[i] & 0xff) }
  str(s: string): void { this.bytes(new TextEncoder().encode(s)) }
  toArray(): number[] { return this.buf }
}

interface TrackItem { tick: number; order: number; write: (o: Out) => void }

function chunk(items: TrackItem[], name: string): number[] {
  items.sort((a, b) => a.tick - b.tick || a.order - b.order)
  const o = new Out()
  const nm = new TextEncoder().encode(name.slice(0, SMF_CAPS.nameChars))
  o.varlen(0); o.u8(0xff, 0x03); o.varlen(nm.length); o.bytes(nm)
  let t = 0
  for (const it of items) { o.varlen(it.tick - t); t = it.tick; it.write(o) }
  o.varlen(0); o.u8(0xff, 0x2f, 0)
  const body = o.toArray()
  const h = new Out()
  h.str('MTrk'); h.u32(body.length); h.bytes(body)
  return h.toArray()
}

export function writeSmf(data: SmfData): { bytes: Uint8Array; warnings: string[] } {
  const w = new Warnings()
  if (!data.tracks.length || data.tracks.length + 1 > SMF_CAPS.tracks) fail(`MIDI export needs 1-${SMF_CAPS.tracks - 1} tracks`)
  const cmap: TrackItem[] = []
  const tempoSorted = [...data.tempo].sort((a, b) => a.tick - b.tick)
  if (!tempoSorted.length || tempoSorted[0].tick !== 0) tempoSorted.unshift({ tick: 0, bpm: tempoSorted[0]?.bpm ?? 120 })
  let ramps = 0
  for (const t of tempoSorted) {
    if (t.ramp) ramps++
    const us = Math.min(0xffffff, Math.max(1, Math.round(60_000_000 / t.bpm)))
    cmap.push({ tick: t.tick, order: 0, write: (o) => { o.u8(0xff, 0x51, 3, us >> 16, us >> 8, us) } })
  }
  if (ramps) w.add(`${ramps} tempo ramp(s) were exported as tempo steps; the MIDI file format has no ramps`)
  // bars -> ticks
  const sigs = [...data.sig].sort((a, b) => a.bar - b.bar)
  let tick = 0, bar = 1
  for (let i = 0; i < sigs.length; i++) {
    const s = sigs[i]
    if (i === 0 && s.bar !== 1) fail('First time signature must be at bar 1')
    const prev = sigs[i - 1]
    if (prev) tick += (s.bar - bar) * prev.num * (TICKS_PER_QUARTER * 4 / prev.den)
    bar = s.bar
    const dd = Math.log2(s.den)
    if (!Number.isInteger(dd)) fail(`Time signature denominator ${s.den} cannot be written`)
    const at = tick
    cmap.push({ tick: at, order: 0, write: (o) => { o.u8(0xff, 0x58, 4, s.num, dd, 24, 8) } })
  }
  const trackChunks: number[][] = [chunk(cmap, 'Tempo')]
  for (const tr of data.tracks) {
    const items: TrackItem[] = []
    for (const n of tr.notes) {
      if (!(n.tick >= 0 && n.duration > 0 && n.tick + n.duration <= MAX_TICKS)) fail('A note has an invalid time range')
      items.push({ tick: n.tick, order: 2, write: (o) => o.u8(0x90 | n.channel, n.pitch, n.velocity) })
      items.push({ tick: n.tick + n.duration, order: 0, write: (o) => o.u8(0x80 | n.channel, n.pitch, n.releaseVelocity ?? 0) })
    }
    for (const e of tr.events) {
      const ch = e.channel
      switch (e.type) {
        case 'cc': items.push({ tick: e.tick, order: 1, write: (o) => o.u8(0xb0 | ch, e.number!, e.value!) }); break
        case 'polyPressure': items.push({ tick: e.tick, order: 1, write: (o) => o.u8(0xa0 | ch, e.number!, e.value!) }); break
        case 'program': items.push({ tick: e.tick, order: 1, write: (o) => o.u8(0xc0 | ch, e.value!) }); break
        case 'channelPressure': items.push({ tick: e.tick, order: 1, write: (o) => o.u8(0xd0 | ch, e.value!) }); break
        case 'pitchBend': items.push({ tick: e.tick, order: 1, write: (o) => o.u8(0xe0 | ch, e.value! & 127, (e.value! >> 7) & 127) }); break
        case 'sysex': items.push({ tick: e.tick, order: 1, write: (o) => { o.u8(0xf0); o.varlen(e.data!.length + 1); o.bytes(e.data!); o.u8(0xf7) } }); break
        default: w.add(`Control type "${String(e.type)}" cannot be written and was skipped`)
      }
    }
    trackChunks.push(chunk(items, tr.name))
  }
  const out = new Out()
  out.str('MThd'); out.u32(6); out.u16(1); out.u16(trackChunks.length); out.u16(TICKS_PER_QUARTER)
  const head = out.toArray()
  const all = head.concat(...trackChunks)
  if (all.length > SMF_CAPS.bytes) fail('The exported MIDI file would exceed the size limit')
  return { bytes: Uint8Array.from(all), warnings: w.done() }
}
