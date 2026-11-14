/**
 * Music Studio design primitives (SH-3): the pure maths behind the internal track header, channel strip, meters, clip
 * canvases and musical ruler. INTERNAL: nothing here is reachable in the shipped UI (flag `musicStudio` is off); it is shown
 * only in the dev gallery (`?view=music-gallery`, unpackaged + MM_TEST_HOOKS=1). No audio engine and no project data.
 */

// ---- decibels, faders, meters ------------------------------------------------------------------------------------

export const FADER_MIN_DB = -60
export const FADER_MAX_DB = 6
export const METER_FLOOR_DB = -60

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v)

/** Linear amplitude (0..) to dBFS; silence is -Infinity. */
export const ampToDb = (a: number): number => (a > 0 ? 20 * Math.log10(a) : -Infinity)

/**
 * Fader position (0 bottom .. 1 top) to dB. Piecewise so unity (0 dB) sits at 0.75 of travel and the bottom is -infinity (shown
 * as the fader minimum).
 */
/** MX-1b2: the fader top is +6 dB by default; a view preference may raise it to +12 dB. Unity (0 dB) stays at the same travel position. */
export const FADER_TOPS_DB = [6, 12] as const
export function faderToDb(pos: number, maxDb: number = FADER_MAX_DB): number {
  const p = clamp(pos, 0, 1)
  if (p <= 0) return -Infinity
  if (p >= 0.75) return ((p - 0.75) / 0.25) * maxDb
  return FADER_MIN_DB * (1 - p / 0.75) ** 1.6
}

export function dbToFader(db: number, maxDb: number = FADER_MAX_DB): number {
  if (!(db > -Infinity) || db <= FADER_MIN_DB) return 0
  if (db >= maxDb) return 1
  if (db >= 0) return 0.75 + (db / maxDb) * 0.25
  return 0.75 * (1 - (db / FADER_MIN_DB) ** (1 / 1.6))
}

export function dbLabel(db: number): string {
  if (!(db > -Infinity) || db <= FADER_MIN_DB) return '-inf'
  const r = Math.round(db * 10) / 10
  return `${r > 0 ? '+' : ''}${r.toFixed(1)}`
}

/** Pan -1 (left) .. +1 (right) as "L40", "C", "R12". */
export function panLabel(pan: number): string {
  const v = Math.round(clamp(pan, -1, 1) * 100)
  return v === 0 ? 'C' : v < 0 ? `L${-v}` : `R${v}`
}

/** Pan knob sweep: full left is -135 degrees, centre 0 (12 o'clock), full right +135 (clockwise). */
export const PAN_KNOB_SWEEP_DEG = 135
export const panKnobAngle = (pan: number): number => clamp(pan, -1, 1) * PAN_KNOB_SWEEP_DEG

/** Pan from a relative pointer drag: right or up raises pan, 150 px for the full range (Ctrl/Cmd: 10x finer). */
export function panFromDrag(startPan: number, dx: number, dy: number, fine: boolean): number {
  const px = fine ? 1500 : 150
  return clamp(startPan + (dx - dy) / px, -1, 1)
}

/**
 * Typed fader value: "-6", "-6.5 dB", "+3", "-inf". Returns dB (-Infinity for "-inf"/"off"), or null when it is not a number.
 * The caller clamps to the allowed gain range.
 */
export function parseDbInput(raw: string): number | null {
  const t = raw.trim().toLowerCase().replace(/\s*db$/, '').replace(',', '.').replace('−', '-')
  if (/^[-+]?(inf|infinity|∞)$/.test(t) || t === 'off') return -Infinity
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(t)) return null
  const v = Number(t)
  return Number.isFinite(v) ? v : null
}

/** Typed pan: "C", "L40", "R12" (percent, as shown by panLabel) or a signed percent such as "-40". Returns -1..1 or null. */
export function parsePanInput(raw: string): number | null {
  const t = raw.trim().toLowerCase().replace('−', '-').replace(',', '.')
  if (t === 'c' || t === 'centre' || t === 'center') return 0
  const m = /^([lr])\s*(\d+\.?\d*)$/.exec(t)
  const v = m ? (m[1] === 'l' ? -1 : 1) * Number(m[2]) : /^[-+]?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : null
  return v === null || !Number.isFinite(v) ? null : clamp(v / 100, -1, 1)
}

export type MeterZone ='low' | 'mid' | 'hot' | 'clip'

/** Meter bar fill 0..1 for a dB level (linear in dB between the floor and 0). */
export const meterFill = (db: number, floor = METER_FLOOR_DB): number => (db > -Infinity ? clamp((db - floor) / -floor, 0, 1) : 0)

export function meterZone(db: number): MeterZone {
  return db >= 0 ? 'clip' : db >= -6 ? 'hot' : db >= -18 ? 'mid' : 'low'
}

export type MeterKind = 'peak' | 'rms' | 'lufs' | 'gr'

/** MX5a: the gain-reduction meter's full scale in dB (a bar grows with the reduction). */
export const GR_METER_RANGE_DB = 24

/** Reading text for a meter: peak/RMS in dBFS, loudness in LUFS, gain reduction in dB. */
export function meterReading(kind: MeterKind, db: number): string {
  if (kind === 'gr') return `${(Math.round(Math.min(0, db) * 10) / 10).toFixed(1)} dB`
  const v = db > -Infinity ? (Math.round(db * 10) / 10).toFixed(1) : '-inf'
  return `${v} ${kind === 'lufs' ? 'LUFS' : 'dBFS'}`
}

/** Peak-hold state: holds the peak for `holdMs`, then falls at `fallDbPerSec`. Pure so it can be tested without a clock. */
export interface PeakHold { db: number; at: number }
export function peakHold(prev: PeakHold, level: number, now: number, holdMs = 1500, fallDbPerSec = 20): PeakHold {
  if (level >= prev.db) return { db: level, at: now }
  const over = now - prev.at - holdMs
  if (over <= 0) return prev
  return { db: Math.max(level, prev.db - (over / 1000) * fallDbPerSec), at: prev.at + holdMs }
}

// ---- musical ruler ----------------------------------------------------------------------------------------------

export const TICKS_PER_BEAT = 480

export interface Meter { bpm: number; num: number; den: number }
export interface Bbt { bar: number; beat: number; tick: number }

const beatSeconds = (m: Meter): number => (60 / m.bpm) * (4 / m.den)

/** Seconds to bar|beat|tick (all 1-based except ticks). */
export function secondsToBbt(sec: number, m: Meter): Bbt {
  const totalBeats = Math.max(0, sec) / beatSeconds(m)
  let whole = Math.floor(totalBeats + 1e-9)
  let tick = Math.round((totalBeats - whole) * TICKS_PER_BEAT)
  if (tick >= TICKS_PER_BEAT) { tick = 0; whole++ }
  return { bar: Math.floor(whole / m.num) + 1, beat: (whole % m.num) + 1, tick }
}

export function bbtToSeconds(b: Bbt, m: Meter): number {
  const beats = (b.bar - 1) * m.num + (b.beat - 1) + b.tick / TICKS_PER_BEAT
  return beats * beatSeconds(m)
}

export const bbtLabel = (b: Bbt): string => `${b.bar}.${b.beat}.${String(b.tick).padStart(3, '0')}`

/** Timecode mm:ss.cc (hours when needed), shown beside the musical position. */
export function timecodeLabel(sec: number): string {
  const s = isFinite(sec) && sec > 0 ? sec : 0
  const cs = Math.floor(s * 100 + 1e-6)
  const h = Math.floor(cs / 360000), m = Math.floor(cs / 6000) % 60, ss = Math.floor(cs / 100) % 60
  return `${h > 0 ? `${h}:` : ''}${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`
}

export interface RulerMark { x: number; level: 'bar' | 'beat' | 'sub'; label: string | null; bar: number; beat: number }

/**
 * Marks for the visible span [fromSec, toSec]. Density thins itself: bar lines are labelled only when at least `minLabelPx`
 * apart (every 2nd, 4th, 8th... bar otherwise), beats appear when they are `minTickPx` apart, then 16th subdivisions.
 */
export function rulerMarks(fromSec: number, toSec: number, pxPerSec: number, m: Meter, minTickPx = 8, minLabelPx = 56): RulerMark[] {
  if (!(pxPerSec > 0) || !(toSec > fromSec) || !(m.bpm > 0) || m.num < 1) return []
  const beat = beatSeconds(m)
  const beatPx = beat * pxPerSec
  const subPer = beatPx / 4 >= minTickPx ? 4 : beatPx / 2 >= minTickPx ? 2 : 1
  const showBeats = beatPx >= minTickPx
  const barPx = beatPx * m.num
  let barStep = 1
  while (barPx * barStep < minLabelPx && barStep < 1 << 20) barStep *= 2
  const step = beat / subPer
  const out: RulerMark[] = []
  const first = Math.max(0, Math.floor(fromSec / step))
  const last = Math.ceil(toSec / step)
  for (let i = first; i <= last && out.length < 4000; i++) {
    const t = i * step
    const beatIndex = i / subPer
    const onBeat = i % subPer === 0
    const bar = Math.floor(beatIndex / m.num) + 1
    const inBar = (onBeat ? beatIndex % m.num : 0) + 1
    const isBar = onBeat && beatIndex % m.num === 0
    if (isBar) {
      const labelled = (bar - 1) % barStep === 0
      out.push({ x: (t - fromSec) * pxPerSec, level: 'bar', label: labelled ? String(bar) : null, bar, beat: 1 })
    } else if (onBeat) {
      if (showBeats && barStep === 1) out.push({ x: (t - fromSec) * pxPerSec, level: 'beat', label: null, bar, beat: inBar })
    } else if (barStep === 1) out.push({ x: (t - fromSec) * pxPerSec, level: 'sub', label: null, bar, beat: inBar })
  }
  return out
}

// ---- virtualization & clip canvases -----------------------------------------------------------------------------

/** The slice of a clip that is on screen (clip-local seconds), so a canvas never draws more than the viewport. */
export function visibleSpan(clipStart: number, clipLen: number, viewStart: number, viewEnd: number): { from: number; to: number } | null {
  const a = Math.max(clipStart, viewStart), b = Math.min(clipStart + clipLen, viewEnd)
  return b > a ? { from: a - clipStart, to: b - clipStart } : null
}

/** Clips overlapping the viewport (+margin), by binary-free linear filter on already time-sorted input; keeps order. */
export function visibleClips<T extends { start: number; length: number }>(clips: readonly T[], viewStart: number, viewEnd: number, margin = 0): T[] {
  return clips.filter((c) => c.start + c.length >= viewStart - margin && c.start <= viewEnd + margin)
}

/**
 * Min/max peak columns for a waveform: `columns` buckets over [from,to) of the samples (-1..1). Bounded work per column
 * (strided when a bucket holds many samples) so zoomed-out drawing stays cheap.
 */
export function waveformColumns(samples: ArrayLike<number>, sampleRate: number, from: number, to: number, columns: number): { min: Float32Array; max: Float32Array } {
  const min = new Float32Array(Math.max(0, columns)), max = new Float32Array(Math.max(0, columns))
  if (columns <= 0 || !(to > from) || !(sampleRate > 0)) return { min, max }
  const s0 = from * sampleRate, per = ((to - from) * sampleRate) / columns
  for (let c = 0; c < columns; c++) {
    const a = Math.max(0, Math.floor(s0 + c * per)), b = Math.min(samples.length, Math.max(a + 1, Math.floor(s0 + (c + 1) * per)))
    const stride = Math.max(1, Math.floor((b - a) / 64))
    let lo = 0, hi = 0
    for (let i = a; i < b; i += stride) {
      const v = samples[i] ?? 0
      if (v < lo) lo = v
      if (v > hi) hi = v
    }
    min[c] = lo
    max[c] = hi
  }
  return { min, max }
}

export interface MidiNote { start: number; length: number; pitch: number; velocity: number }
export interface NoteRect { x: number; y: number; w: number; h: number; velocity: number }

/** Pitch range of a clip's notes padded to at least `minRows` rows, for the MIDI clip thumbnail. */
export function pitchRange(notes: readonly MidiNote[], minRows = 12): { lo: number; hi: number } {
  if (!notes.length) return { lo: 60 - minRows / 2, hi: 60 + minRows / 2 }
  let lo = 127, hi = 0
  for (const n of notes) { if (n.pitch < lo) lo = n.pitch; if (n.pitch > hi) hi = n.pitch }
  while (hi - lo + 1 < minRows) { if (lo > 0) lo--; if (hi - lo + 1 < minRows && hi < 127) hi++ }
  return { lo, hi }
}

/** Pixel rects (in a width x height box) for the notes inside the visible span of a MIDI clip; at least 1px wide. */
export function noteRects(notes: readonly MidiNote[], span: { from: number; to: number }, width: number, height: number, range = pitchRange(notes)): NoteRect[] {
  const dur = span.to - span.from
  if (!(dur > 0) || width <= 0 || height <= 0) return []
  const rows = range.hi - range.lo + 1, rowH = height / rows
  const out: NoteRect[] = []
  for (const n of notes) {
    if (n.start + n.length < span.from || n.start > span.to) continue
    const x = ((Math.max(n.start, span.from) - span.from) / dur) * width
    const x2 = ((Math.min(n.start + n.length, span.to) - span.from) / dur) * width
    out.push({ x, y: (range.hi - n.pitch) * rowH, w: Math.max(1, x2 - x), h: Math.max(1, rowH - 0.5), velocity: clamp(n.velocity, 0, 127) / 127 })
  }
  return out
}

// ---- track header / channel strip state -------------------------------------------------------------------------

export interface StripState { mute: boolean; solo: boolean; arm: boolean }
export type StripToggle = keyof StripState

/** Toggle a strip button; arming never mutes (the usual DAW rule), soloing does not touch mute state. */
export const toggleStrip = (s: StripState, k: StripToggle): StripState => ({ ...s, [k]: !s[k] })

/** Keyboard step for a slider-like control (fader/pan): arrows 1 step, Shift 10x, Home/End to the ends, null when not handled. */
export function sliderKey(key: string, shift: boolean, value: number, min: number, max: number, step: number): number | null {
  const big = step * (shift ? 10 : 1)
  switch (key) {
    case 'ArrowUp': case 'ArrowRight': return clamp(value + big, min, max)
    case 'ArrowDown': case 'ArrowLeft': return clamp(value - big, min, max)
    case 'PageUp': return clamp(value + step * 10, min, max)
    case 'PageDown': return clamp(value - step * 10, min, max)
    case 'Home': return min
    case 'End': return max
    default: return null
  }
}

/** MX-1c: the strip colours and icons (icon ids must match TRACK_ICON_IDS in music/model.ts). */
export const TRACK_COLORS: readonly { hex: string; name: string }[] = [
  { hex: '#e5484d', name: 'Red' }, { hex: '#f76b15', name: 'Orange' }, { hex: '#f5d90a', name: 'Yellow' }, { hex: '#30a46c', name: 'Green' },
  { hex: '#12a594', name: 'Teal' }, { hex: '#0090ff', name: 'Blue' }, { hex: '#6e56cf', name: 'Violet' }, { hex: '#d6409f', name: 'Pink' }
]
/** Colour-blind-safe strip colours (Okabe-Ito set plus white; min pairwise distance under protan/deutan simulation is tested). Settings > Accessibility; same count as TRACK_COLORS. */
export const TRACK_COLORS_CB: readonly { hex: string; name: string }[] = [
  { hex: '#d55e00', name: 'Vermillion' }, { hex: '#e69f00', name: 'Orange' }, { hex: '#f0e442', name: 'Yellow' }, { hex: '#009e73', name: 'Bluish green' },
  { hex: '#56b4e9', name: 'Sky blue' }, { hex: '#0072b2', name: 'Blue' }, { hex: '#cc79a7', name: 'Reddish purple' }, { hex: '#ffffff', name: 'White' }
]
export const trackPalette = (colorBlindSafe: boolean | undefined): readonly { hex: string; name: string }[] => (colorBlindSafe ? TRACK_COLORS_CB : TRACK_COLORS)
export const TRACK_ICONS: readonly { id: string; glyph: string; name: string }[] = [
  { id: 'mic', glyph: '🎤', name: 'Microphone' }, { id: 'guitar', glyph: '🎸', name: 'Guitar' }, { id: 'keys', glyph: '🎹', name: 'Keys' },
  { id: 'drums', glyph: '🥁', name: 'Drums' }, { id: 'bass', glyph: '🎻', name: 'Bass' }, { id: 'vocal', glyph: '🗣', name: 'Voice' },
  { id: 'synth', glyph: '🎛', name: 'Synth' }, { id: 'fx', glyph: '✨', name: 'Effects' }, { id: 'speaker', glyph: '🔊', name: 'Speaker' }, { id: 'note', glyph: '🎵', name: 'Note' }
]
export const trackIconGlyph = (id: string | undefined): string => TRACK_ICONS.find((i) => i.id === id)?.glyph ?? ''

/** The dev gallery is opened by the main process only (unpackaged + MM_TEST_HOOKS=1 + isolated data + MM_TEST_GALLERY=music). */
export const galleryRequested = (env: Record<string, string | undefined>): boolean => env['MM_TEST_GALLERY'] === 'music'
