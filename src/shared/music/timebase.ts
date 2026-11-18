/**
 * Canonical timing model for the DAW (DAW-B4). Pure functions, no clock, no UI.
 *
 * Three clocks, one contract:
 *  - audio/music: integer SAMPLE position at the project sample rate (44.1/48/88.2/96/176.4/192 kHz) and musical TICKS
 *    (480 per quarter note; bpm always counts quarter notes; a bar holds `num * 4/den` quarter notes);
 *  - video: integer FRAMES at a rational fps (e.g. 30000/1001), shown as timecode (drop-frame for 29.97/59.94).
 * Tempo only links samples <-> ticks. Frames <-> samples depend on sample rate and fps alone, so tempo edits can never
 * move video frame times (see `locateAfterTempoChange` for what happens to music clips).
 *
 * Rounding rules (documented, tested by test/fixtures/timebase/*.json):
 *  - ticks -> samples: round to nearest sample; step tempo and ramps are evaluated in double precision from each segment start
 *    (no per-tick accumulation, so no drift over hours);
 *  - samples -> ticks: fractional ticks are kept (`samplesToTicks`), `samplesToBbt` floors to a whole tick and returns the
 *    remainder in `subTick`; bbt -> samples with the same `subTick` round-trips every sample within +-0 (step) / +-1 (ramps);
 *  - samples -> frames: floor (a frame covers [start, next start)); frames -> samples: ceil of the exact start, so
 *    frames -> samples -> frames is the identity.
 *
 * `src/shared/musicUi.ts` (ruler labels) stays separate on purpose: it takes one constant meter, works in float seconds and is
 * display-only. Anything that schedules audio or converts positions uses this module.
 */

export const TICKS_PER_QUARTER = 480
/** The one list of supported sample rates (up to 192 kHz); audioDevices, audioProtocol and the music model import it. */
export const SAMPLE_RATES = [44100, 48000, 88200, 96000, 176400, 192000] as const
export const MAX_SUPPORTED_SAMPLE_RATE = 192000

// Size caps: a corrupt project must not allocate unboundedly.
export const MAX_TEMPO_EVENTS = 4096
export const MAX_SIG_EVENTS = 4096
export const MIN_BPM = 1
export const MAX_BPM = 1000
export const MAX_TICKS = 2 ** 40 // ~ 2.3e6 hours at 120 bpm; keeps all arithmetic exact in doubles
const VALID_DEN = [1, 2, 4, 8, 16, 32]
const MAX_SIG_NUM = 64

/** Tempo event at an absolute tick. `ramp: true` = bpm moves linearly (in bpm, over ticks) to the next event's bpm. */
export interface TempoEvent { tick: number; bpm: number; ramp?: boolean }
/** Time signature taking effect at the start of `bar` (1-based). */
export interface SigEvent { bar: number; num: number; den: number }
export interface TempoMapData { tempo: TempoEvent[]; sig: SigEvent[]; key?: string | null }
export interface Bbt { bar: number; beat: number; tick: number; subTick: number }
/**
 * Music-clip anchoring (existing). Maps to TIME-ANCHORING kinds:
 *  - `musical` ≡ beat (bar/beat/tick; follows tempo)
 *  - `absolute` ≡ absolute seconds via samples (ignores tempo)
 * Frame and sample kinds are used by video items; see `TimeAnchorKind`.
 */
export type AnchorMode = 'musical' | 'absolute'
/**
 * Authoritative four kinds (docs/spec/TIME-ANCHORING.md). Wire onto this module; do not add
 * conversion helpers elsewhere.
 */
export type TimeAnchorKind = 'beat' | 'frame' | 'sample' | 'absolute'
export interface Fps { num: number; den: number }

/** Documented round-trip ε for property tests (TIME-ANCHORING.md). */
export const TIME_ROUND_TRIP = {
  /** Step-tempo samples ↔ ticks ↔ samples. */
  sampleStep: 0,
  /** Ramp-tempo samples ↔ ticks ↔ samples (nearest-sample rounding). */
  sampleRamp: 1,
  /** frames → samples → frames identity. */
  frameIdentity: 0,
  /** Absolute seconds → samples → seconds (nearest sample / sr). */
  secondsViaSample: (sr: number): number => 0.5 / sr,
} as const

export function anchorModeToKind(mode: AnchorMode): TimeAnchorKind {
  return mode === 'musical' ? 'beat' : 'absolute'
}

/** Music clips only accept beat/absolute; frame/sample return null. */
export function kindToAnchorMode(kind: TimeAnchorKind): AnchorMode | null {
  if (kind === 'beat') return 'musical'
  if (kind === 'absolute') return 'absolute'
  return null
}

export const FPS = {
  '23.976': { num: 24000, den: 1001 }, '24': { num: 24, den: 1 }, '25': { num: 25, den: 1 },
  '29.97': { num: 30000, den: 1001 }, '30': { num: 30, den: 1 }, '50': { num: 50, den: 1 },
  '59.94': { num: 60000, den: 1001 }, '60': { num: 60, den: 1 },
} as const satisfies Record<string, Fps>

const NTSC_RATES: readonly Fps[] = [FPS['23.976'], FPS['29.97'], FPS['59.94']]
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)

/**
 * Exact rational for a project's legacy float `fps` (migration of files that stored 29.97 etc. as
 * a float). The NTSC rates (23.976/29.97/59.94, also their exact floats) map to n*1000/1001;
 * integer rates to n/1; any other rate to its milli-fps value reduced. Null when not a usable rate.
 */
export function fpsToRational(fps: number): Fps | null {
  if (typeof fps !== 'number' || !Number.isFinite(fps) || fps <= 0 || fps > 1000) return null
  const ntsc = NTSC_RATES.find((r) => Math.abs(fps - r.num / r.den) < 5e-4)
  if (ntsc) return { num: ntsc.num, den: ntsc.den }
  const milli = Math.round(fps * 1000)
  if (milli < 1) return null
  const g = gcd(milli, 1000)
  return { num: milli / g, den: 1000 / g }
}

/** Float value of a rational fps (display and legacy fields only; use frame math with the rational). */
export const fpsToNumber = (f: Fps): number => f.num / f.den

export class TimebaseError extends Error {}
const fail = (m: string): never => { throw new TimebaseError(m) }
const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n)

function checkRate(sr: number): void {
  if (!(SAMPLE_RATES as readonly number[]).includes(sr)) fail(`unsupported sample rate ${sr}`)
}
function checkFps(f: Fps): void {
  if (!isInt(f?.num) || !isInt(f?.den) || f.num < 1 || f.den < 1 || f.den > 10000 || f.num > 1_000_000) fail('invalid fps')
}

interface Seg { t0: number; s0: number; b0: number; b1: number; len: number }

export class TempoMap {
  readonly sr: number
  readonly data: TempoMapData
  private segs: Seg[] = []
  private sigTick: number[] = [] // start tick of each signature event
  private ticksPerBar: number[] = []
  private readonly K: number // samples * bpm per tick

  constructor(data: TempoMapData, sr: number) {
    checkRate(sr)
    this.sr = sr
    this.K = (sr * 60) / TICKS_PER_QUARTER
    const { tempo, sig } = data ?? ({} as TempoMapData)
    if (!Array.isArray(tempo) || tempo.length < 1 || tempo.length > MAX_TEMPO_EVENTS) fail('tempo event count out of range')
    if (!Array.isArray(sig) || sig.length < 1 || sig.length > MAX_SIG_EVENTS) fail('signature event count out of range')
    tempo.forEach((e, i) => {
      if (!isInt(e.tick) || e.tick < 0 || e.tick > MAX_TICKS) fail('tempo tick out of range')
      if (typeof e.bpm !== 'number' || !Number.isFinite(e.bpm) || e.bpm < MIN_BPM || e.bpm > MAX_BPM) fail('bpm out of range')
      if (i === 0 && e.tick !== 0) fail('first tempo event must be at tick 0')
      if (i > 0 && e.tick <= tempo[i - 1].tick) fail('tempo events must be strictly increasing')
      if (e.ramp && i === tempo.length - 1) fail('last tempo event cannot ramp')
    })
    sig.forEach((e, i) => {
      if (!isInt(e.bar) || e.bar < 1 || e.bar > MAX_TICKS) fail('signature bar out of range')
      if (!isInt(e.num) || e.num < 1 || e.num > MAX_SIG_NUM || !VALID_DEN.includes(e.den)) fail('invalid time signature')
      if (i === 0 && e.bar !== 1) fail('first signature must be at bar 1')
      if (i > 0 && e.bar <= sig[i - 1].bar) fail('signature events must be strictly increasing')
    })
    this.data = { tempo: tempo.map(e => ({ ...e })), sig: sig.map(e => ({ ...e })), key: data.key ?? null }
    // signature start ticks
    let t = 0
    sig.forEach((e, i) => {
      if (i > 0) t += (e.bar - sig[i - 1].bar) * ((sig[i - 1].num * 4 * TICKS_PER_QUARTER) / sig[i - 1].den)
      if (t > MAX_TICKS) fail('signature map too long')
      this.sigTick.push(t)
      this.ticksPerBar.push((e.num * 4 * TICKS_PER_QUARTER) / e.den)
    })
    // tempo segments
    let s = 0
    tempo.forEach((e, i) => {
      const next = tempo[i + 1]
      const ramp = !!e.ramp && next !== undefined && next.bpm !== e.bpm
      const len = next ? next.tick - e.tick : Infinity
      this.segs.push({ t0: e.tick, s0: s, b0: e.bpm, b1: ramp ? next.bpm : e.bpm, len })
      if (next) s += this.segSamples(this.segs[i], len)
    })
  }

  private segSamples(g: Seg, ticks: number): number {
    if (g.b0 === g.b1) return (this.K * ticks) / g.b0
    const k = (g.b1 - g.b0) / g.len
    return (this.K / k) * Math.log((g.b0 + k * ticks) / g.b0)
  }

  /** Exact (fractional) tick -> sample position (not rounded). */
  ticksToSamplesExact(ticks: number): number {
    if (!Number.isFinite(ticks) || ticks < 0 || ticks > MAX_TICKS) fail('tick out of range')
    const g = this.segs[this.segIndex(ticks, 't0')]
    return g.s0 + this.segSamples(g, ticks - g.t0)
  }
  ticksToSamples(ticks: number): number { return Math.round(this.ticksToSamplesExact(ticks)) }

  /** Sample position -> fractional ticks. */
  samplesToTicks(sample: number): number {
    if (!Number.isFinite(sample) || sample < 0 || sample > Number.MAX_SAFE_INTEGER) fail('sample out of range')
    const g = this.segs[this.segIndex(sample, 's0')]
    const s = sample - g.s0
    if (g.b0 === g.b1) return g.t0 + (s * g.b0) / this.K
    const k = (g.b1 - g.b0) / g.len
    return g.t0 + (g.b0 * (Math.exp((k * s) / this.K) - 1)) / k
  }

  private segIndex(v: number, key: 't0' | 's0'): number {
    let lo = 0, hi = this.segs.length - 1
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (this.segs[mid][key] <= v) lo = mid; else hi = mid - 1
    }
    return lo
  }

  private sigIndexForTick(tick: number): number {
    let lo = 0, hi = this.sigTick.length - 1
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (this.sigTick[mid] <= tick) lo = mid; else hi = mid - 1
    }
    return lo
  }

  ticksToBbt(ticksIn: number): Bbt {
    if (!Number.isFinite(ticksIn) || ticksIn < 0) fail('tick out of range')
    const r = Math.round(ticksIn)
    const snap = Math.abs(ticksIn - r) < 1e-6 // float noise from the sample->tick inverse must not show as 479.999 ticks
    const whole = snap ? r : Math.floor(ticksIn)
    const subTick = snap ? 0 : ticksIn - whole
    const i = this.sigIndexForTick(whole)
    const rel = whole - this.sigTick[i]
    const tpb = this.ticksPerBar[i]
    const barsIn = Math.floor(rel / tpb)
    const inBar = rel - barsIn * tpb
    const beatTicks = (4 * TICKS_PER_QUARTER) / this.data.sig[i].den
    const beat = Math.floor(inBar / beatTicks)
    return { bar: this.data.sig[i].bar + barsIn, beat: beat + 1, tick: inBar - beat * beatTicks, subTick }
  }

  bbtToTicks(b: Bbt): number {
    if (!isInt(b.bar) || b.bar < 1 || !isInt(b.beat) || b.beat < 1 || !isInt(b.tick) || b.tick < 0) fail('invalid bbt')
    let lo = 0, hi = this.data.sig.length - 1
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (this.data.sig[mid].bar <= b.bar) lo = mid; else hi = mid - 1
    }
    const sg = this.data.sig[lo]
    const beatTicks = (4 * TICKS_PER_QUARTER) / sg.den
    if (b.beat > sg.num || b.tick >= beatTicks) fail('bbt beat/tick out of range for the signature')
    const t = this.sigTick[lo] + (b.bar - sg.bar) * this.ticksPerBar[lo] + (b.beat - 1) * beatTicks + b.tick + (b.subTick ?? 0)
    if (t > MAX_TICKS) fail('tick out of range')
    return t
  }

  samplesToBbt(sample: number): Bbt { return this.ticksToBbt(this.samplesToTicks(sample)) }
  bbtToSamples(b: Bbt): number { return this.ticksToSamples(this.bbtToTicks(b)) }
  samplesToSeconds(sample: number): number { return sample / this.sr }

  /** Snap a sample position to the nearest grid line (grid in ticks, e.g. 480 = quarter, 120 = 16th; or 'bar'). */
  quantize(sample: number, grid: number | 'bar'): number {
    const ticks = this.samplesToTicks(sample)
    let q: number
    if (grid === 'bar') {
      const b = this.ticksToBbt(ticks)
      const start = this.bbtToTicks({ bar: b.bar, beat: 1, tick: 0, subTick: 0 })
      const i = this.sigIndexForTick(start)
      q = ticks - start >= this.ticksPerBar[i] / 2 ? start + this.ticksPerBar[i] : start
    } else {
      if (!isInt(grid) || grid < 1 || grid > TICKS_PER_QUARTER * 64) fail('invalid grid')
      q = Math.round(ticks / grid) * grid
    }
    return this.ticksToSamples(q)
  }
}

/**
 * Where a clip sits after the tempo map changes from `before` to `after`.
 *  - 'musical': the clip keeps its musical (tick) position, so its sample position moves with the new tempo.
 *  - 'absolute': the clip keeps its sample position, so its bar position moves.
 * Defaults (task 3260): musical for MIDI/loops, absolute for recorded audio. Video frame times are never touched.
 */
export function locateAfterTempoChange(before: TempoMap, after: TempoMap, sample: number, mode: AnchorMode): { sample: number; ticks: number } {
  if (before.sr !== after.sr) fail('sample rate must match')
  if (mode === 'absolute') return { sample, ticks: after.samplesToTicks(sample) }
  const ticks = before.samplesToTicks(sample)
  return { sample: after.ticksToSamples(ticks), ticks }
}

// ---- video: frames and timecode -----------------------------------------------------------------------------------

/** floor(sample * fps / sr) */
export function samplesToFrames(sample: number, sr: number, fps: Fps): number {
  checkRate(sr); checkFps(fps)
  if (!isInt(sample) || sample < 0) fail('sample out of range')
  return Number((BigInt(sample) * BigInt(fps.num)) / (BigInt(fps.den) * BigInt(sr)))
}

/** ceil(frame * sr / fps): first sample of the frame, so samplesToFrames(framesToSamples(f)) === f. */
export function framesToSamples(frame: number, sr: number, fps: Fps): number {
  checkRate(sr); checkFps(fps)
  if (!isInt(frame) || frame < 0) fail('frame out of range')
  const n = BigInt(frame) * BigInt(fps.den) * BigInt(sr), d = BigInt(fps.num)
  return Number((n + d - 1n) / d)
}

export const isDropFrameRate = (f: Fps): boolean => (f.num === 30000 || f.num === 60000) && f.den === 1001

/** HH:MM:SS:FF (';' before FF for drop-frame). Drop-frame is only valid for 29.97 and 59.94. */
export function framesToTimecode(frame: number, fps: Fps, dropFrame = false): string {
  checkFps(fps)
  if (!isInt(frame) || frame < 0) fail('frame out of range')
  if (dropFrame && !isDropFrameRate(fps)) fail('drop-frame is only defined for 29.97 and 59.94')
  const nominal = Math.round(fps.num / fps.den)
  let f = frame
  if (dropFrame) {
    const drop = nominal === 30 ? 2 : 4
    const per10 = nominal * 600 - drop * 9, perMin = nominal * 60 - drop
    const d = Math.floor(f / per10), m = f % per10
    f += drop * 9 * d + (m > drop ? drop * Math.floor((m - drop) / perMin) : 0)
  }
  const ff = f % nominal, ss = Math.floor(f / nominal) % 60, mm = Math.floor(f / (nominal * 60)) % 60, hh = Math.floor(f / (nominal * 3600))
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(hh)}:${p(mm)}:${p(ss)}${dropFrame ? ';' : ':'}${p(ff)}`
}

/** HH:MM:SS:FF / HH:MM:SS;FF -> frame number (inverse of `framesToTimecode`). Labels that drop-frame skips (e.g. 00:01:00;00) are rejected. */
export function timecodeToFrames(tc: string, fps: Fps, dropFrame = false): number {
  checkFps(fps)
  if (dropFrame && !isDropFrameRate(fps)) fail('drop-frame is only defined for 29.97 and 59.94')
  const m = /^(\d{2}):(\d{2}):(\d{2})([:;])(\d{2})$/.exec(tc)
  if (!m) return fail('invalid timecode')
  const [hh, mm, ss, ff] = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[5])]
  const nominal = Math.round(fps.num / fps.den)
  if (mm > 59 || ss > 59 || ff >= nominal) fail('timecode field out of range')
  if ((m[4] === ';') !== dropFrame) fail('timecode separator does not match drop-frame mode')
  const total = (hh * 3600 + mm * 60 + ss) * nominal + ff
  if (!dropFrame) return total
  const drop = nominal === 30 ? 2 : 4
  if (ss === 0 && ff < drop && mm % 10 !== 0) fail('that drop-frame label does not exist')
  const totalMinutes = hh * 60 + mm
  return total - drop * (totalMinutes - Math.floor(totalMinutes / 10))
}

/** Seconds <-> samples. Seconds are display/import values; samples are the truth. Rounds to the nearest sample. */
export function secondsToSamples(sec: number, sr: number): number {
  checkRate(sr)
  if (!Number.isFinite(sec) || sec < 0 || sec > 2 ** 40 / sr) fail('seconds out of range')
  return Math.round(sec * sr)
}

/** Exact start time of a frame in seconds as a double (frame * den / num). For display; schedule with `framesToSamples`. */
export function framesToSeconds(frame: number, fps: Fps): number {
  checkFps(fps)
  if (!isInt(frame) || frame < 0) fail('frame out of range')
  return (frame * fps.den) / fps.num
}

/**
 * Seconds -> frame. 'floor' = the frame being shown at that time (matches `samplesToFrames`); 'round' = nearest frame boundary
 * (use for imported cut points); 'ceil' = first frame at or after. A relative 1e-9 guard stops float noise from moving an exact
 * boundary (`framesToSeconds(n)` always maps back to n in every mode).
 */
export function secondsToFrames(sec: number, fps: Fps, mode: 'floor' | 'round' | 'ceil' = 'floor'): number {
  checkFps(fps)
  if (!Number.isFinite(sec) || sec < 0 || sec > 2 ** 40) fail('seconds out of range')
  const exact = (sec * fps.num) / fps.den
  const nearest = Math.round(exact)
  if (Math.abs(exact - nearest) <= 1e-9 * Math.max(1, exact)) return nearest
  return mode === 'floor' ? Math.floor(exact) : mode === 'ceil' ? Math.ceil(exact) : nearest
}

/** Samples of one frame boundary-to-boundary: frame `n` covers [framesToSamples(n), framesToSamples(n+1)). Length varies by at most 1 sample at non-integer ratios. */
export function frameSpanSamples(frame: number, sr: number, fps: Fps): { start: number; end: number } {
  return { start: framesToSamples(frame, sr, fps), end: framesToSamples(frame + 1, sr, fps) }
}

/** Music-domain sample position -> timecode of the frame showing at that sample. */
export function samplesToTimecode(sample: number, sr: number, fps: Fps, dropFrame = false): string {
  return framesToTimecode(samplesToFrames(sample, sr, fps), fps, dropFrame)
}

// ---- sync between the music and video timelines --------------------------------------------------------------------

/** Relationship between music zero and video zero. `driftCorrection` is a stored field only; the follower algorithm is `correctDrift` in transportDrift.ts. */
export interface SyncModel {
  videoOffsetSamples: number // music-sample position of video frame 0 (may be negative: video starts earlier)
  latencySamples: number // measured output/monitoring latency to compensate (>= 0)
  driftCorrection: 'planned' | null
}
export const defaultSync = (): SyncModel => ({ videoOffsetSamples: 0, latencySamples: 0, driftCorrection: null })

export function validateSync(s: SyncModel): SyncModel {
  if (!isInt(s?.videoOffsetSamples) || Math.abs(s.videoOffsetSamples) > 2 ** 40) fail('invalid video offset')
  if (!isInt(s.latencySamples) || s.latencySamples < 0 || s.latencySamples > 2 ** 32) fail('invalid latency')
  return s
}

/** Music sample -> video frame (floor), using the offset only. Latency is applied by the scheduler, not here. */
export function musicSampleToVideoFrame(sample: number, sync: SyncModel, sr: number, fps: Fps): number {
  const v = sample - validateSync(sync).videoOffsetSamples
  return v <= 0 ? 0 : samplesToFrames(v, sr, fps)
}
export function videoFrameToMusicSample(frame: number, sync: SyncModel, sr: number, fps: Fps): number {
  return framesToSamples(frame, sr, fps) + validateSync(sync).videoOffsetSamples
}

// ---- TIME-ANCHORING resolve / relocate (no second conversion surface) ---------------------------------------------

export interface TimeAnchorValue {
  kind: TimeAnchorKind
  /** beat: musical tick; frame: frame index; sample: sample index; absolute: seconds (float). */
  value: number
}

/** Resolve an anchor to project sample position (music line). Absolute uses nearest sample. */
export function resolveAnchorToSample(a: TimeAnchorValue, tempo: TempoMap, fps: Fps): number {
  checkFps(fps)
  if (a.kind === 'beat') {
    if (!Number.isFinite(a.value) || a.value < 0 || a.value > MAX_TICKS) fail('beat tick out of range')
    return tempo.ticksToSamples(a.value)
  }
  if (a.kind === 'frame') {
    if (!isInt(a.value) || a.value < 0) fail('frame out of range')
    return framesToSamples(a.value, tempo.sr, fps)
  }
  if (a.kind === 'sample') {
    if (!isInt(a.value) || a.value < 0) fail('sample out of range')
    return a.value
  }
  return secondsToSamples(a.value, tempo.sr)
}

/** Resolve an anchor to absolute seconds (montage display / legacy video start). */
export function resolveAnchorToSeconds(a: TimeAnchorValue, tempo: TempoMap, fps: Fps): number {
  return resolveAnchorToSample(a, tempo, fps) / tempo.sr
}

/**
 * Capture the current sample position as an anchor of the requested kind.
 * Absolute stores seconds; beat stores ticks; frame/sample store their indices.
 */
export function captureAnchor(kind: TimeAnchorKind, sample: number, tempo: TempoMap, fps: Fps): TimeAnchorValue {
  if (!isInt(sample) || sample < 0) fail('sample out of range')
  if (kind === 'beat') return { kind, value: tempo.samplesToTicks(sample) }
  if (kind === 'frame') return { kind, value: samplesToFrames(sample, tempo.sr, fps) }
  if (kind === 'sample') return { kind, value: sample }
  return { kind: 'absolute', value: sample / tempo.sr }
}

/**
 * After a tempo-map change: beat anchors keep ticks (sample moves); absolute/frame/sample keep
 * their stored unit (sample may be recomputed from frame/absolute via the new map's sample rate).
 * `before`/`after` must share the same sample rate (use `relocateAnchorAfterSampleRateChange` for rate edits).
 */
export function relocateAnchorAfterTempoChange(a: TimeAnchorValue, before: TempoMap, after: TempoMap, fps: Fps): TimeAnchorValue {
  if (before.sr !== after.sr) fail('sample rate must match')
  if (a.kind === 'beat') {
    const sample = resolveAnchorToSample(a, before, fps)
    const ticks = before.samplesToTicks(sample)
    // Prefer the stored tick when the value was already a tick; else re-capture from the old sample.
    const tick = Number.isFinite(a.value) ? a.value : ticks
    return { kind: 'beat', value: tick }
  }
  return a
}

/** After fps change: frame anchors keep frame index; others keep their stored unit. */
export function relocateAnchorAfterFpsChange(a: TimeAnchorValue, _oldFps: Fps, _newFps: Fps): TimeAnchorValue {
  return a
}

/**
 * After project sample-rate change: rebuild a TempoMap at the new rate for beat resolution;
 * sample anchors keep the sample index; absolute keeps seconds; frame keeps frame index.
 */
export function relocateAnchorAfterSampleRateChange(a: TimeAnchorValue): TimeAnchorValue {
  return a
}
