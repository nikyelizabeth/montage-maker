/**
 * Insert chains (task DAW-C8): the project data for built-in processors, their parameter tables, and the pure chain edits
 * (add, remove, reorder, copy/paste, presets). Mirrors native/audio-service/src/Dsp.h: type ids, parameter order and defaults
 * must match it (test/audioInserts.test.ts checks the table against the native header text).
 */

export const MAX_INSERTS = 6
/** Values per insert on the wire and in the engine (native mmdsp::kParams; 16 -> 32 with parametricEq, G4 format note). */
export const MAX_INSERT_PARAMS = 32

/** Append-only (planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md): the saved string is the identity, ids are never renumbered. */
export const INSERT_TYPES = ['eq', 'highpass', 'lowpass', 'compressor', 'limiter', 'gate', 'delay', 'reverb', 'parametricEq', 'chorus', 'flanger', 'saturation', 'utility', 'convReverb', 'deEsser', 'multiband', 'hardware', 'amp', 'cabinet', 'phaser', 'autoFilter', 'transient', 'imager', 'crusher'] as const
export type InsertType = (typeof INSERT_TYPES)[number]
/** Native type id (0 is "none"). */
export const INSERT_TYPE_ID: Record<InsertType, number> = { eq: 1, highpass: 2, lowpass: 3, compressor: 4, limiter: 5, gate: 6, delay: 7, reverb: 8, parametricEq: 9, chorus: 12, flanger: 13, saturation: 10, utility: 11, convReverb: 14, deEsser: 15, multiband: 16, hardware: 17, amp: 18, cabinet: 19, phaser: 20, autoFilter: 21, transient: 22, imager: 23, crusher: 24 }
/** Types offered in the "+ Insert" menu (a type whose editor is not finished is left out here while it ships dark). */
export const OFFERED_INSERT_TYPES: readonly InsertType[] = INSERT_TYPES
/** Hardware insert (native FxType 17): device channels it may address and the largest round trip it reports (kHwCh, kMaxHwLat). */
export const HW_INSERT_CHANNELS = 32
export const HW_INSERT_MAX_LATENCY = 131072
/** The types a 1.6.10 build knows, with their parameter counts: a chain using anything else grows the saved format. */
const V1_PARAM_COUNTS: Partial<Record<InsertType, number>> = { eq: 12, highpass: 2, lowpass: 2, compressor: 6, limiter: 3, gate: 6, delay: 4, reverb: 3 }
/** Types added after 1.6.10 that later got appended parameters: their parameter count in the release that added them. */
const FIRST_PARAM_COUNTS: Partial<Record<InsertType, number>> = { parametricEq: 29 }

export interface ParamSpec {
  key: string
  label: string
  unit: string
  min: number
  max: number
  def: number
  /** Only these values are valid (an enumerated choice, e.g. a filter shape); absent = any value in min..max. */
  steps?: readonly number[]
  /** Choice names for `steps`, same order (labels for editors). */
  stepLabels?: readonly string[]
  /** Optional tooltip per choice in `steps`, same order (e.g. the latency/CPU cost of an oversampling factor). */
  stepTitles?: readonly string[]
  /** The value may be automated (built-in parameter automation, task 3589g, addresses it by `key`). */
  automatable?: boolean
  /** Stored and sent like any parameter but not offered in editors yet (the feature behind it is not finished). */
  hidden?: boolean
}

// ---- parametricEq (3589c): 6 bands + high-/low-pass + output; native layout in native/audio-service/src/BuiltinEq.h ----
/** Band shapes (value 0 = band off). */
export const PEQ_SHAPES = [0, 1, 2, 3, 4] as const
export const PEQ_SHAPE_LABELS = ['Off', 'Bell', 'Low shelf', 'High shelf', 'Notch'] as const
/** High-/low-pass slopes in dB/oct (0 = filter off). */
export const PEQ_SLOPES = [0, 6, 12, 18, 24, 36, 48] as const
export const PEQ_BANDS = 6
const peqBand = (n: number, shape: number, freq: number, q: number): ParamSpec[] => [
  { key: `b${n}shape`, label: `Band ${n} shape`, unit: '', min: 0, max: 4, def: shape, steps: PEQ_SHAPES, stepLabels: PEQ_SHAPE_LABELS, automatable: true },
  { key: `b${n}freq`, label: `Band ${n} frequency`, unit: 'Hz', min: 20, max: 20000, def: freq, automatable: true },
  { key: `b${n}gain`, label: `Band ${n} gain`, unit: 'dB', min: -24, max: 24, def: 0, automatable: true },
  { key: `b${n}q`, label: `Band ${n} Q`, unit: '', min: 0.1, max: 18, def: q, automatable: true }
]
const peqPass = (k: 'hp' | 'lp', name: string, freq: number): ParamSpec[] => [
  { key: `${k}slope`, label: `${name} slope`, unit: 'dB/oct', min: 0, max: 48, def: 0, steps: PEQ_SLOPES, stepLabels: PEQ_SLOPES.map((s) => (s === 0 ? 'Off' : `${s} dB/oct`)), automatable: true },
  { key: `${k}freq`, label: `${name} frequency`, unit: 'Hz', min: 10, max: 22000, def: freq, automatable: true }
]

// ---- dynamics key input (3589d): compressor and gate, native layout in Dsp.h ----
/** Gate look-ahead choices in ms (each one is a latency the engine reports to PDC). */
export const GATE_LOOKAHEAD_MS = [0, 0.5, 1, 2, 5, 10] as const
/** Key source (0 self, 1 external: no key connected = self) and key high-pass in Hz (below 20 = off, 24 dB/oct, detector only). */
const keyParams = (): ParamSpec[] => [
  { key: 'keySource', label: 'Key input', unit: '', min: 0, max: 1, def: 0, steps: [0, 1], stepLabels: ['Self', 'External'] },
  { key: 'keyHighPass', label: 'Key high-pass', unit: 'Hz', min: 0, max: 500, def: 0, automatable: true }
]

/**
 * Stereo mode of the compressor, gate and parametric EQ (native stereoMode in Dsp.h): stereo (left/right, linked), or only the
 * mid ((L+R)/2) or only the side ((L-R)/2) is processed and the other part passes unchanged. A mode change restarts the
 * processor's state, so it is a choice and not automatable.
 */
export const STEREO_MODE_LABELS = ['Stereo', 'Mid only', 'Side only'] as const
const stereoModeParam = (): ParamSpec => ({ key: 'stereoMode', label: 'Stereo mode', unit: '', min: 0, max: 2, def: 0, steps: [0, 1, 2], stepLabels: STEREO_MODE_LABELS })
/** Oversampling cascade latency in frames per factor (native oversampleLatency; independent of the sample rate). */
export const OVERSAMPLE_LATENCY_FRAMES: Readonly<Record<number, number>> = { 1: 0, 2: 43, 4: 50, 8: 53 }
/**
 * Oversampling choice of the nonlinear built-ins (saturation, compressor, limiter): 1x / 2x / 4x / 8x through the native
 * Oversample.h cascade. Each factor is a latency reported to PDC (OVERSAMPLE_LATENCY_FRAMES), so it is a choice and not
 * automatable. Compressor and limiter default to 1x (the sound of projects saved before the choice existed).
 * `exactLatency`: the added latency is exactly the cascade's (saturation, compressor) and is named in samples; the limiter's
 * also depends on the sample rate and Peak mode (limiterLatencyFrames), so its tooltip says "adds latency" without a number.
 */
const oversampleParam = (def: 1 | 2, exactLatency: boolean): ParamSpec => ({
  key: 'oversample', label: 'Oversampling', unit: '', min: 1, max: 8, def, steps: [1, 2, 4, 8], stepLabels: ['1x', '2x', '4x', '8x'],
  stepTitles: [1, 2, 4, 8].map((f) =>
    f === 1
      ? 'No oversampling: no added latency'
      : `Less aliasing; adds ${exactLatency ? `${OVERSAMPLE_LATENCY_FRAMES[f]} samples of ` : ''}latency and about ${f}x the CPU`
  )
})

// ---- tempo sync (delay, chorus, flanger): note values, native noteBeats() in Dsp.h ----
/** Note value choices: index / 3 = 1/1 .. 1/32, index % 3 = straight, dotted, triplet. 9 = 1/8. */
export const NOTE_VALUE_STEPS = Array.from({ length: 18 }, (_, i) => i)
export const NOTE_VALUE_LABELS = NOTE_VALUE_STEPS.map((i) => `1/${2 ** Math.floor(i / 3)}${['', ' dotted', ' triplet'][i % 3]}`)
/** Length of a note value in quarter-note beats (native noteBeats). */
export const noteBeats = (index: number): number => {
  const k = Math.min(17, Math.max(0, Math.round(index)))
  const b = 4 / 2 ** Math.floor(k / 3)
  return k % 3 === 1 ? b * 1.5 : k % 3 === 2 ? (b * 2) / 3 : b
}
// sync is a mode switch (resets the time source), the note value is a choice; neither is automatable
const syncParams = (what: string, noteDef: number): ParamSpec[] => [
  { key: 'sync', label: `${what} sync`, unit: '', min: 0, max: 1, def: 0, steps: [0, 1], stepLabels: ['Off', 'Tempo'] },
  { key: 'note', label: 'Note value', unit: '', min: 0, max: 17, def: noteDef, steps: NOTE_VALUE_STEPS, stepLabels: NOTE_VALUE_LABELS }
]
const modParams = (rate: number, depth: number): ParamSpec[] => [
  { key: 'rate', label: 'Rate', unit: 'Hz', min: 0.01, max: 10, def: rate, automatable: true },
  { key: 'depth', label: 'Depth', unit: 'ms', min: 0, max: 10, def: depth, automatable: true }
]

const eqBand = (n: number, freq: number, q: number): ParamSpec[] => [
  { key: `f${n}`, label: `Band ${n} frequency`, unit: 'Hz', min: 20, max: 20000, def: freq },
  { key: `g${n}`, label: `Band ${n} gain`, unit: 'dB', min: -24, max: 24, def: 0 },
  { key: `q${n}`, label: `Band ${n} Q`, unit: '', min: 0.1, max: n === 1 || n === 4 ? 4 : 18, def: q }
]

// ---- multiband compressor (MX-7), native layout in native/audio-service/src/Multiband.h ----
export const MB_MAX_BANDS = 5
/** Look-ahead choices in ms (each one is a latency the engine reports to PDC). */
export const MB_LOOKAHEAD_MS = [0, 1, 2, 5, 10] as const
/** Index of band n's (1-based) threshold; ratio, attack, release, gain follow. */
export const mbBandParam = (n: number): number => 5 + 5 * (n - 1)
const mbBand = (n: number, attack: number, release: number): ParamSpec[] => [
  { key: `b${n}threshold`, label: `Band ${n} threshold`, unit: 'dB', min: -60, max: 0, def: -20, automatable: true },
  { key: `b${n}ratio`, label: `Band ${n} ratio`, unit: ':1', min: 1, max: 20, def: 2, automatable: true },
  { key: `b${n}attack`, label: `Band ${n} attack`, unit: 'ms', min: 0.1, max: 200, def: attack, automatable: true },
  { key: `b${n}release`, label: `Band ${n} release`, unit: 'ms', min: 5, max: 2000, def: release, automatable: true },
  { key: `b${n}gain`, label: `Band ${n} gain`, unit: 'dB', min: -24, max: 24, def: 0, automatable: true }
]

/** Parameter tables in native order (p[0], p[1], ...). */
export const INSERT_PARAMS: Record<InsertType, ParamSpec[]> = {
  eq: [...eqBand(1, 100, 0.7), ...eqBand(2, 400, 1), ...eqBand(3, 2500, 1), ...eqBand(4, 8000, 0.7)],
  highpass: [
    { key: 'freq', label: 'Frequency', unit: 'Hz', min: 10, max: 22000, def: 80 },
    { key: 'slope', label: 'Slope', unit: 'dB/oct', min: 12, max: 48, def: 12 }
  ],
  lowpass: [
    { key: 'freq', label: 'Frequency', unit: 'Hz', min: 10, max: 22000, def: 12000 },
    { key: 'slope', label: 'Slope', unit: 'dB/oct', min: 12, max: 48, def: 12 }
  ],
  // Parameters after the 1.6.10 ones are appended (G4 format note (c)); their defaults reproduce the 1.6.10 sound exactly.
  compressor: [
    { key: 'threshold', label: 'Threshold', unit: 'dB', min: -60, max: 0, def: -18 },
    { key: 'ratio', label: 'Ratio', unit: ':1', min: 1, max: 100, def: 3 },
    { key: 'attack', label: 'Attack', unit: 'ms', min: 0.05, max: 500, def: 10 },
    { key: 'release', label: 'Release', unit: 'ms', min: 1, max: 5000, def: 120 },
    { key: 'knee', label: 'Knee', unit: 'dB', min: 0, max: 24, def: 6 },
    { key: 'makeup', label: 'Makeup gain', unit: 'dB', min: -24, max: 24, def: 0 },
    ...keyParams(),
    { key: 'detector', label: 'Detector', unit: '', min: 0, max: 1, def: 0, steps: [0, 1], stepLabels: ['Peak', 'RMS'] },
    stereoModeParam(),
    // detector, gain computer and gain at the high rate: fast settings stop folding back as aliasing
    oversampleParam(1, true)
  ],
  limiter: [
    { key: 'ceiling', label: 'Ceiling', unit: 'dBFS', min: -24, max: 0, def: -1 },
    { key: 'release', label: 'Release', unit: 'ms', min: 1, max: 2000, def: 80 },
    { key: 'input', label: 'Input gain', unit: 'dB', min: -12, max: 24, def: 0 },
    // true peak: the ceiling is in dBTP (4x oversampled detector) and the look-ahead grows by the filter delay (not automatable)
    { key: 'mode', label: 'Peak mode', unit: '', min: 0, max: 1, def: 0, steps: [0, 1], stepLabels: ['Sample peak', 'True peak'] },
    // the detector reads the oversampled input and the gain is applied at the high rate; latency limiterLatencyFrames
    oversampleParam(1, false)
  ],
  gate: [
    { key: 'threshold', label: 'Threshold', unit: 'dB', min: -90, max: 0, def: -50 },
    { key: 'ratio', label: 'Ratio', unit: ':1', min: 1, max: 100, def: 20 },
    { key: 'attack', label: 'Attack', unit: 'ms', min: 0.05, max: 200, def: 1 },
    { key: 'release', label: 'Release', unit: 'ms', min: 1, max: 5000, def: 100 },
    { key: 'hold', label: 'Hold', unit: 'ms', min: 0, max: 2000, def: 50 },
    { key: 'range', label: 'Range', unit: 'dB', min: -90, max: 0, def: -80 },
    ...keyParams(),
    // look-ahead delays the audio and is reported to PDC, so it is a choice and not automatable
    { key: 'lookahead', label: 'Look-ahead', unit: 'ms', min: 0, max: 10, def: 0, steps: GATE_LOOKAHEAD_MS, stepLabels: GATE_LOOKAHEAD_MS.map((v) => (v === 0 ? 'Off' : `${v} ms`)) },
    { key: 'hysteresis', label: 'Hysteresis', unit: 'dB', min: 0, max: 12, def: 2, automatable: true },
    stereoModeParam()
  ],
  delay: [
    { key: 'time', label: 'Time', unit: 'ms', min: 1, max: 1000, def: 350 },
    { key: 'feedback', label: 'Feedback', unit: '', min: 0, max: 0.95, def: 0.35 },
    { key: 'damping', label: 'Damping', unit: 'Hz', min: 200, max: 20000, def: 6000 },
    { key: 'pingpong', label: 'Ping-pong', unit: '', min: 0, max: 1, def: 0 },
    // synced: the time follows the project tempo (no tempo = the Time above)
    ...syncParams('Tempo', 9),
    { key: 'offset', label: 'Right offset', unit: '%', min: -50, max: 50, def: 0, automatable: true }
  ],
  reverb: [
    { key: 'size', label: 'Size', unit: '', min: 0, max: 1, def: 0.5 },
    { key: 'damping', label: 'Damping', unit: '', min: 0, max: 1, def: 0.5 },
    { key: 'width', label: 'Width', unit: '', min: 0, max: 1, def: 1 },
    { key: 'predelay', label: 'Pre-delay', unit: 'ms', min: 0, max: 200, def: 0, automatable: true },
    // RT60 in seconds; below 0.2 the tail length follows Size (the 1.6.10 reverb)
    { key: 'decay', label: 'Decay time', unit: 's', min: 0, max: 20, def: 0, automatable: true },
    // on the wet signal, 12 dB/oct; below 20 Hz / below 1000 Hz = off
    { key: 'lowcut', label: 'Low cut', unit: 'Hz', min: 0, max: 1000, def: 0, automatable: true },
    { key: 'highcut', label: 'High cut', unit: 'Hz', min: 0, max: 20000, def: 0, automatable: true },
    // 0 = late tail only, 1 = early reflections only
    { key: 'early', label: 'Early / late', unit: '', min: 0, max: 1, def: 0, automatable: true }
  ],
  // defaults: flat bands (low shelf, 4 bells, high shelf), filters off, output 0 dB = a bit-exact passthrough
  parametricEq: [
    ...peqBand(1, 2, 80, 0.7), ...peqBand(2, 1, 250, 1), ...peqBand(3, 1, 1000, 1),
    ...peqBand(4, 1, 2500, 1), ...peqBand(5, 1, 6000, 1), ...peqBand(6, 3, 12000, 0.7),
    ...peqPass('hp', 'High-pass', 30), ...peqPass('lp', 'Low-pass', 18000),
    { key: 'output', label: 'Output gain', unit: 'dB', min: -24, max: 24, def: 0, automatable: true },
    stereoModeParam()
  ],
  // chorus / flanger: wet only (the insert's dry/wet blends), LFO phase 0 at render start; synced = one LFO cycle per note
  chorus: [
    ...modParams(0.8, 3),
    { key: 'delay', label: 'Delay', unit: 'ms', min: 1, max: 40, def: 15, automatable: true },
    { key: 'voices', label: 'Voices', unit: '', min: 1, max: 4, def: 2, steps: [1, 2, 3, 4], stepLabels: ['1', '2', '3', '4'] },
    { key: 'spread', label: 'Stereo spread', unit: '', min: 0, max: 1, def: 1, automatable: true },
    ...syncParams('Rate', 0)
  ],
  flanger: [
    ...modParams(0.25, 2),
    { key: 'delay', label: 'Delay', unit: 'ms', min: 0.1, max: 10, def: 1, automatable: true },
    { key: 'feedback', label: 'Feedback', unit: '', min: -0.95, max: 0.95, def: 0.5, automatable: true },
    { key: 'spread', label: 'Stereo spread', unit: '', min: 0, max: 1, def: 0.5, automatable: true },
    ...syncParams('Rate', 0)
  ],
  // drive is applied before the shaper (whose ceiling is 0 dBFS); auto gain divides by the drive again, so signals below the
  // soft knee (-6 dBFS after drive) keep their level. Oversampling 2x / 4x / 8x adds a fixed latency (SATURATION_LATENCY_FRAMES).
  saturation: [
    { key: 'mode', label: 'Mode', unit: '', min: 0, max: 3, def: 0, steps: [0, 1, 2, 3], stepLabels: ['Soft clip', 'Tape', 'Tube', 'Hard clip'] },
    { key: 'drive', label: 'Drive', unit: 'dB', min: 0, max: 36, def: 6, automatable: true },
    // tilt around 1 kHz after the shaper: + brighter, - darker (half the value on each side)
    { key: 'tone', label: 'Tone', unit: 'dB', min: -12, max: 12, def: 0, automatable: true },
    { key: 'output', label: 'Output gain', unit: 'dB', min: -24, max: 24, def: 0, automatable: true },
    { key: 'autoGain', label: 'Auto gain', unit: '', min: 0, max: 1, def: 1, steps: [0, 1], stepLabels: ['Off', 'On'] },
    oversampleParam(2, true)
  ],
  // order: polarity, swap, DC filter, mono, width (shared/music/stereoWidth.ts maths), balance, gain
  utility: [
    // -100 dB = silence (minus infinity)
    { key: 'gain', label: 'Gain', unit: 'dB', min: -100, max: 24, def: 0, automatable: true },
    // -100 = left only, +100 = right only; the louder side stays at unity
    { key: 'balance', label: 'Balance', unit: '%', min: -100, max: 100, def: 0, automatable: true },
    { key: 'width', label: 'Width', unit: '%', min: 0, max: 200, def: 100, automatable: true },
    { key: 'invertL', label: 'Invert left', unit: '', min: 0, max: 1, def: 0, steps: [0, 1], stepLabels: ['Off', 'On'] },
    { key: 'invertR', label: 'Invert right', unit: '', min: 0, max: 1, def: 0, steps: [0, 1], stepLabels: ['Off', 'On'] },
    { key: 'mono', label: 'Mono', unit: '', min: 0, max: 1, def: 0, steps: [0, 1], stepLabels: ['Off', 'On'] },
    { key: 'swap', label: 'Swap left / right', unit: '', min: 0, max: 1, def: 0, steps: [0, 1], stepLabels: ['Off', 'On'] },
    // 5 Hz first-order high-pass on both channels
    { key: 'dcFilter', label: 'DC filter', unit: '', min: 0, max: 1, def: 0, steps: [0, 1], stepLabels: ['Off', 'On'] }
  ],
  // convolution reverb (native Convolver.h / ConvIr.h): wet only, CONV_REVERB_LATENCY_FRAMES latency. The IR choice, decay trim
  // and source build a new convolver on the engine's control thread (an IR change crossfades), so they are not automatable.
  convReverb: [
    { key: 'ir', label: 'Impulse response', unit: '', min: 0, max: 5, def: 1, steps: [0, 1, 2, 3, 4, 5], stepLabels: ['Small room', 'Studio room', 'Concert hall', 'Cathedral', 'Plate', 'Spring'] },
    { key: 'predelay', label: 'Pre-delay', unit: 'ms', min: 0, max: 200, def: 0, automatable: true },
    // share of the IR kept (the end fades out)
    { key: 'trim', label: 'Decay trim', unit: '%', min: 10, max: 100, def: 100 },
    { key: 'width', label: 'Width', unit: '%', min: 0, max: 200, def: 100, automatable: true },
    // on the wet signal, 12 dB/oct; below 20 Hz / below 1000 Hz = off
    { key: 'lowcut', label: 'Low cut', unit: 'Hz', min: 0, max: 1000, def: 0, automatable: true },
    { key: 'highcut', label: 'High cut', unit: 'Hz', min: 0, max: 20000, def: 0, automatable: true },
    { key: 'output', label: 'Output gain', unit: 'dB', min: -24, max: 24, def: 0, automatable: true },
    // 1 = the user's own IR file attached to the insert (none attached = the built-in IR above). Hidden until user IRs can be
    // attached; the slot exists now so the saved format does not change again then.
    { key: 'source', label: 'IR source', unit: '', min: 0, max: 1, def: 0, steps: [0, 1], stepLabels: ['Built-in', 'Own file'] }
  ],
  // de-esser (native deEss in Dsp.h): the detector hears everything above `freq` (24 dB/oct); whatever goes over the threshold
  // is removed, at most `range` dB; attack 0.5 ms. Split turns down a high shelf at `freq`, wideband the whole signal. Below
  // the threshold the output is the input unchanged. No latency.
  deEsser: [
    { key: 'freq', label: 'Frequency', unit: 'Hz', min: 2000, max: 12000, def: 6000, automatable: true },
    { key: 'threshold', label: 'Threshold', unit: 'dB', min: -60, max: 0, def: -30, automatable: true },
    { key: 'range', label: 'Range', unit: 'dB', min: 0, max: 24, def: 6, automatable: true },
    { key: 'release', label: 'Release', unit: 'ms', min: 10, max: 500, def: 60, automatable: true },
    { key: 'mode', label: 'Mode', unit: '', min: 0, max: 1, def: 0, steps: [0, 1], stepLabels: ['Split', 'Wideband'] },
    // output = only what the detector hears, to find the frequency of the sibilance
    { key: 'listen', label: 'Listen', unit: '', min: 0, max: 1, def: 0, steps: [0, 1], stepLabels: ['Off', 'On'] }
  ],
  // multiband compressor (native Multiband.h): 3..5 bands split by Linkwitz-Riley crossovers whose bands sum flat; each band
  // has its own compressor (6 dB soft knee, linked peak detector) and gain. Crossovers are kept ascending by the engine.
  // Look-ahead is a latency reported to PDC, so it is a choice (MB_LOOKAHEAD_MS) and not automatable; band count restarts state.
  multiband: [
    { key: 'bands', label: 'Bands', unit: '', min: 3, max: 5, def: 3, steps: [3, 4, 5], stepLabels: ['3', '4', '5'] },
    { key: 'x1', label: 'Crossover 1', unit: 'Hz', min: 20, max: 20000, def: 150, automatable: true },
    { key: 'x2', label: 'Crossover 2', unit: 'Hz', min: 20, max: 20000, def: 1500, automatable: true },
    { key: 'x3', label: 'Crossover 3', unit: 'Hz', min: 20, max: 20000, def: 6000, automatable: true },
    { key: 'x4', label: 'Crossover 4', unit: 'Hz', min: 20, max: 20000, def: 12000, automatable: true },
    ...mbBand(1, 20, 200), ...mbBand(2, 10, 150), ...mbBand(3, 5, 100), ...mbBand(4, 5, 100), ...mbBand(5, 3, 80),
    { key: 'lookahead', label: 'Look-ahead', unit: 'ms', min: 0, max: 10, def: 0, steps: MB_LOOKAHEAD_MS, stepLabels: MB_LOOKAHEAD_MS.map((m) => (m === 0 ? 'Off' : `${m} ms`)) },
    { key: 'output', label: 'Output', unit: 'dB', min: -24, max: 24, def: 0, automatable: true }
  ],
  // external hardware insert (native Dsp.h type 17): the signal leaves on a device output pair and comes back on an input pair.
  // The round trip is measured by the ping (measureRoundTrip on the send pair) and reported to PDC, so it is not automatable;
  // 0 = not measured. Channels are 1-based first channels of the pair; mono sends (L+R)/2 on `send` and returns `ret` on both.
  hardware: [
    { key: 'send', label: 'Send to outputs', unit: '', min: 1, max: HW_INSERT_CHANNELS, def: 3 },
    { key: 'ret', label: 'Return from inputs', unit: '', min: 1, max: HW_INSERT_CHANNELS, def: 1 },
    { key: 'latency', label: 'Round trip', unit: 'samples', min: 0, max: HW_INSERT_MAX_LATENCY, def: 0 },
    { key: 'sendGain', label: 'Send level', unit: 'dB', min: -24, max: 24, def: 0, automatable: true },
    { key: 'returnGain', label: 'Return level', unit: 'dB', min: -24, max: 24, def: 0, automatable: true },
    { key: 'channels', label: 'Channels', unit: '', min: 0, max: 1, def: 0, steps: [0, 1], stepLabels: ['Stereo', 'Mono'] },
    // the device rate the round trip was measured at (0 = not measured); the engine ignores it, the editor warns when it differs
    { key: 'measuredRate', label: 'Measured at', unit: 'Hz', min: 0, max: 384000, def: 0, hidden: true }
  ],
  // amp (native Dsp.h type 18, original design): tightness high-pass -> gain -> oversampled asymmetric shaper -> DC block -> tone
  // stack (bass shelf 120 Hz, mid bell 700 Hz, treble shelf 3.2 kHz) -> level. Oversampling 2x / 4x / 8x adds the cascade's latency
  // (SATURATION_LATENCY_FRAMES, reported to PDC); the voicing and oversampling choices are not automatable. Pair with a cabinet.
  amp: [
    { key: 'voicing', label: 'Voicing', unit: '', min: 0, max: 3, def: 1, steps: [0, 1, 2, 3], stepLabels: ['Clean', 'Crunch', 'Lead', 'Bass DI'] },
    { key: 'gain', label: 'Gain', unit: 'dB', min: 0, max: 48, def: 18, automatable: true },
    { key: 'bass', label: 'Bass', unit: 'dB', min: -12, max: 12, def: 0, automatable: true },
    { key: 'mid', label: 'Mid', unit: 'dB', min: -12, max: 12, def: 0, automatable: true },
    { key: 'treble', label: 'Treble', unit: 'dB', min: -12, max: 12, def: 0, automatable: true },
    { key: 'tight', label: 'Tightness', unit: 'Hz', min: 20, max: 400, def: 80, automatable: true },
    { key: 'level', label: 'Level', unit: 'dB', min: -24, max: 12, def: -6, automatable: true },
    oversampleParam(2, true)
  ],
  // cabinet (native Dsp.h type 19): a synthesised speaker voicing (high-pass, cone resonance, upper-mid peak, 24 dB/oct low-pass),
  // minimum-phase IIR: no impulse response files, no latency. Brightness moves the upper-mid peak (mic position).
  cabinet: [
    { key: 'model', label: 'Cabinet', unit: '', min: 0, max: 4, def: 2, steps: [0, 1, 2, 3, 4], stepLabels: ['Open 1x12', 'Combo 2x12', 'Closed 4x12', 'Bass 1x15', 'Bass 8x10'] },
    { key: 'brightness', label: 'Mic brightness', unit: 'dB', min: -6, max: 6, def: 0, automatable: true },
    { key: 'level', label: 'Level', unit: 'dB', min: -24, max: 12, def: 0, automatable: true }
  ],
  // ---- MX-effects-pack (native CreativeFx.h, types 20..24): none reports latency; LFO phase 0 at render start ----
  // phaser: wet only (the insert's dry/wet makes the notches); even stage counts; synced = one LFO cycle per note
  phaser: [
    { key: 'rate', label: 'Rate', unit: 'Hz', min: 0.01, max: 10, def: 0.4, automatable: true },
    // sweep = +- 2 x depth octaves around the centre
    { key: 'depth', label: 'Depth', unit: '', min: 0, max: 1, def: 0.7, automatable: true },
    { key: 'center', label: 'Centre', unit: 'Hz', min: 100, max: 8000, def: 800, automatable: true },
    { key: 'stages', label: 'Stages', unit: '', min: 2, max: 12, def: 4, steps: [2, 4, 6, 8, 10, 12], stepLabels: ['2', '4', '6', '8', '10', '12'] },
    { key: 'feedback', label: 'Feedback', unit: '', min: -0.95, max: 0.95, def: 0.3, automatable: true },
    { key: 'spread', label: 'Stereo spread', unit: '', min: 0, max: 1, def: 0.5, automatable: true },
    ...syncParams('Rate', 0)
  ],
  // auto-filter: state-variable filter swept by an LFO or by the input level; fully in the signal path
  autoFilter: [
    { key: 'mode', label: 'Mode', unit: '', min: 0, max: 2, def: 0, steps: [0, 1, 2], stepLabels: ['Low-pass', 'Band-pass', 'High-pass'] },
    { key: 'freq', label: 'Frequency', unit: 'Hz', min: 40, max: 16000, def: 800, automatable: true },
    // sweep = +- 3 x depth octaves (envelope source: 0 to +3 x depth octaves)
    { key: 'depth', label: 'Depth', unit: '', min: 0, max: 1, def: 0.6, automatable: true },
    { key: 'resonance', label: 'Resonance (Q)', unit: '', min: 0.5, max: 12, def: 2, automatable: true },
    { key: 'rate', label: 'Rate', unit: 'Hz', min: 0.01, max: 10, def: 0.5, automatable: true },
    { key: 'spread', label: 'Stereo spread', unit: '', min: 0, max: 1, def: 0, automatable: true },
    ...syncParams('Rate', 0),
    { key: 'source', label: 'Source', unit: '', min: 0, max: 1, def: 0, steps: [0, 1], stepLabels: ['LFO', 'Envelope'] },
    { key: 'follow', label: 'Envelope release', unit: 'ms', min: 10, max: 500, def: 100, automatable: true }
  ],
  // transient shaper: level independent (the dB difference between a fast and a slow envelope); 0 / 0 / 0 dB = bit-exact passthrough
  transient: [
    { key: 'attack', label: 'Attack', unit: 'dB', min: -24, max: 24, def: 6, automatable: true },
    { key: 'sustain', label: 'Sustain', unit: 'dB', min: -24, max: 24, def: 0, automatable: true },
    { key: 'speed', label: 'Detector speed', unit: 'ms', min: 5, max: 100, def: 30, automatable: true },
    { key: 'output', label: 'Output gain', unit: 'dB', min: -24, max: 12, def: 0, automatable: true }
  ],
  // stereo imager: three bands (subtractive crossovers, flat at 100 %), mid/side width per band
  imager: [
    { key: 'lowWidth', label: 'Low width', unit: '%', min: 0, max: 200, def: 100, automatable: true },
    { key: 'midWidth', label: 'Mid width', unit: '%', min: 0, max: 200, def: 100, automatable: true },
    { key: 'highWidth', label: 'High width', unit: '%', min: 0, max: 200, def: 100, automatable: true },
    { key: 'x1', label: 'Crossover 1', unit: 'Hz', min: 40, max: 1000, def: 200, automatable: true },
    { key: 'x2', label: 'Crossover 2', unit: 'Hz', min: 1000, max: 16000, def: 4000, automatable: true },
    { key: 'output', label: 'Output gain', unit: 'dB', min: -24, max: 12, def: 0, automatable: true }
  ],
  // bitcrusher / lo-fi: drive -> bit depth -> sample-rate reduction (hold) -> smoothing low-pass -> output; 24 bits / 1x / 20 kHz = off
  crusher: [
    { key: 'bits', label: 'Bit depth', unit: 'bits', min: 1, max: 24, def: 8, automatable: true },
    { key: 'reduction', label: 'Sample-rate reduction', unit: 'x', min: 1, max: 64, def: 1, automatable: true },
    { key: 'drive', label: 'Drive', unit: 'dB', min: 0, max: 24, def: 0, automatable: true },
    { key: 'smooth', label: 'Smoothing low-pass', unit: 'Hz', min: 1000, max: 20000, def: 20000, automatable: true },
    { key: 'output', label: 'Output gain', unit: 'dB', min: -24, max: 12, def: 0, automatable: true }
  ]
}

/** Default dry/wet per type: reverb, delay and modulation start as sends-like blends, the rest are fully in the signal path. */
export const DEFAULT_MIX: Record<InsertType, number> = { eq: 1, highpass: 1, lowpass: 1, compressor: 1, limiter: 1, gate: 1, delay: 0.3, reverb: 0.25, parametricEq: 1, chorus: 0.5, flanger: 0.5, saturation: 1, utility: 1, convReverb: 0.25, deEsser: 1, multiband: 1, hardware: 1, amp: 1, cabinet: 1, phaser: 0.5, autoFilter: 1, transient: 1, imager: 1, crusher: 1 }

/** Saturation and compressor latency in frames per oversampling factor: the cascade's. */
export const SATURATION_LATENCY_FRAMES = OVERSAMPLE_LATENCY_FRAMES
/** Factor from a stored oversampling value (native oversampleFactorFrom: anything between rounds down; 0 or missing = 1x). */
export const oversampleFactor = (v: number | undefined): 1 | 2 | 4 | 8 => {
  const x = v ?? 1
  return x >= 6 ? 8 : x >= 3 ? 4 : x >= 1.5 ? 2 : 1
}
/**
 * Limiter latency in frames at `rate` Hz (native limiterLatency): look-ahead round(1.5 ms) (8..256 frames), plus in true-peak
 * mode the detector filter (24 frames at 1x; at 2x..8x 24 high-rate frames when rate x factor is below 192 kHz, else none),
 * plus at 2x..8x the cascade and one frame for the gain ramp.
 */
export function limiterLatencyFrames(rate: number, truePeak: boolean, oversample: number | undefined): number {
  const f = oversampleFactor(oversample)
  const look = Math.min(256, Math.max(8, Math.round(0.0015 * rate)))
  const tpFor = (r: number): number => (r < 192000 ? 24 : 0)
  const tp = !truePeak ? 0 : f === 1 ? tpFor(rate) : tpFor(rate * f) / f
  return look + tp + (f > 1 ? OVERSAMPLE_LATENCY_FRAMES[f]! + 1 : 0)
}
/** Convolution reverb latency in frames at any sample rate (native mmconv::kLat, the head partition). */
export const CONV_REVERB_LATENCY_FRAMES = 128

/**
 * The built-in convolution IRs as native ConvIr.h makes them (index = the `ir` parameter): low-band RT60 in seconds and the
 * end of the early reflections in seconds (test/audioInserts.test.ts checks both against the native recipes).
 */
export const CONV_BUILTIN_IRS: readonly { rt60: number; earlyEnd: number }[] = [
  { rt60: 0.45, earlyEnd: 0.025 }, { rt60: 0.9, earlyEnd: 0.045 }, { rt60: 2.6, earlyEnd: 0.09 },
  { rt60: 6.0, earlyEnd: 0.14 }, { rt60: 2.0, earlyEnd: 0 }, { rt60: 1.8, earlyEnd: 0 }
]
/** Length of built-in IR `i` in seconds (native builtinIr: RT60 x 1.15 + early reflections + 50 ms, at most 12 s). */
export const convIrSeconds = (i: number): number => {
  const ir = CONV_BUILTIN_IRS[Math.min(CONV_BUILTIN_IRS.length - 1, Math.max(0, Math.round(i)))]!
  return Math.min(12, ir.rt60 * 1.15 + ir.earlyEnd + 0.05)
}
/**
 * Decay drawing of a convolution reverb with a built-in IR: level (dB, 0 = start of the tail) over seconds. Silent for the
 * pre-delay, then falling 60 dB over the IR's RT60 until the decay trim ends the IR (its last 20 % fade out).
 */
export function convDecayEnvelope(predelayMs: number, irIndex: number, trimPct: number): { points: { t: number; db: number }[]; rt60: number; seconds: number } {
  const pre = Math.min(200, Math.max(0, predelayMs)) / 1000
  const rt60 = CONV_BUILTIN_IRS[Math.min(CONV_BUILTIN_IRS.length - 1, Math.max(0, Math.round(irIndex)))]!.rt60
  const seconds = convIrSeconds(irIndex) * (Math.min(100, Math.max(10, trimPct)) / 100)
  const db = (t: number): number => Math.max(-60, (-60 * t) / rt60)
  const fadeAt = seconds * 0.8
  return { points: [{ t: 0, db: -60 }, { t: pre, db: -60 }, { t: pre, db: 0 }, { t: pre + fadeAt, db: db(fadeAt) }, { t: pre + seconds, db: -60 }], rt60, seconds }
}

/**
 * Processors that report a look-ahead latency with their default parameters, in ms (native: round(1.5 ms * rate)). Set
 * parameters add to it: the limiter's true-peak mode adds 24 frames, the gate reports its look-ahead, saturation its
 * oversampling filters (SATURATION_LATENCY_FRAMES; native latencyFor).
 */
export const LATENCY_MS: Partial<Record<InsertType, number>> = { limiter: 1.5 }

export interface MusicInsert {
  /** Stable id inside the project (for undo, UI keys and presets). */
  id: string
  type: InsertType
  bypass: boolean
  /** Dry/wet 0..1 (1 = fully processed). */
  mix: number
  /** Parameters in the order of `INSERT_PARAMS[type]`. */
  params: number[]
  /**
   * Sidechain key source (compressor and gate only): id of the track whose post-fader signal the detector hears. Absent = the
   * insert's own input. Kept verbatim when it does not play (shared/music/keyRouting.ts); unknown to builds before 1.6.12.
   */
  keyFrom?: string
  [unknown: string]: unknown
}

const isId = (v: unknown): v is string => typeof v === 'string' && v.length >= 1 && v.length <= 64 && /^[A-Za-z0-9_.-]+$/.test(v)

export function defaultParams(type: InsertType): number[] {
  return INSERT_PARAMS[type].map((p) => p.def)
}

// ---- appended parameters (G4 format note (c)) ----------------------------------------------------------------------------
// A stored params array may be SHORTER than the table: a 1.6.10 file has only the 1.6.10 parameters, and the missing ones
// mean their defaults (the engine fills them the same way). This build keeps that canonical short form: appended parameters
// are stored only when one differs from its default, so opening, editing old parameters and re-saving never grows a file.

/** Fewest stored parameters a type accepts (its 1.6.10 count; the full table for types added since). */
export const minInsertParams = (type: InsertType): number => V1_PARAM_COUNTS[type] ?? FIRST_PARAM_COUNTS[type] ?? INSERT_PARAMS[type].length

/** The full parameter list of a known type: stored values, then the defaults of the parameters it does not store. */
export function fullParams(type: InsertType, params: readonly number[]): number[] {
  const spec = INSERT_PARAMS[type]
  return spec.map((p, i) => (i < params.length ? params[i] : p.def))
}

/** The canonical stored form: trailing appended parameters that equal their defaults are left out (never below the 1.6.10 count). */
export function canonicalParams(type: InsertType, params: readonly number[]): number[] {
  const spec = INSERT_PARAMS[type]
  const min = minInsertParams(type)
  let n = params.length
  while (n > min && n <= spec.length && params[n - 1] === spec[n - 1].def) n--
  return params.slice(0, n)
}

export function newInsert(id: string, type: InsertType): MusicInsert {
  return { id, type, bypass: false, mix: DEFAULT_MIX[type], params: canonicalParams(type, defaultParams(type)) }
}

// ---- forward-compatible reader (ARCH-builtin-fx-format-v2-g4, planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md) ----------
// A newer build may save insert types this build does not know, or append parameters to a known type. Such an insert no longer
// makes the whole project invalid: it is kept verbatim (round-trips unchanged), shown as unavailable, sent to the engine as an
// empty (bypassed) position, and the mix render refuses (shared/music/availability.ts) so no file is made without it.

/** Most parameters accepted on an insert from a newer build (planned native kParams 32, with headroom). */
export const MAX_FOREIGN_INSERT_PARAMS = 64
/** How the UI names an insert this build cannot run. */
export const UNAVAILABLE_INSERT_LABEL = 'Unavailable effect (made with a newer version)'
const isForeignType = (v: unknown): boolean => typeof v === 'string' && /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/.test(v)

export const isKnownInsertType = (v: unknown): v is InsertType => (INSERT_TYPES as readonly unknown[]).includes(v)

/** True when this build cannot run the insert: an unknown type, or more parameters than its table (both: made by a newer version). */
export function insertUnavailable(ins: { type: unknown; params: unknown }): boolean {
  if (!isKnownInsertType(ins.type)) return true
  return Array.isArray(ins.params) && ins.params.length > INSERT_PARAMS[ins.type].length
}

/**
 * Why a stored insert is not acceptable (null: fine). Values out of their range are refused, never clamped silently. An insert
 * from a newer build (unknown type, or extra parameters appended to a known type) is accepted when its fields are well formed:
 * the known parameters still have to be in range; the unknown ones only have to be finite numbers.
 */
export function insertProblem(x: unknown): string | null {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) return 'insert is not an object'
  const o = x as Record<string, unknown>
  if (!isId(o['id'])) return 'bad insert id'
  const known = isKnownInsertType(o['type'])
  if (!known && !isForeignType(o['type'])) return 'unknown insert type'
  const spec = known ? INSERT_PARAMS[o['type'] as InsertType] : []
  if (typeof o['bypass'] !== 'boolean') return 'bad bypass flag'
  if (typeof o['mix'] !== 'number' || !(o['mix'] >= 0 && o['mix'] <= 1)) return 'dry/wet out of range'
  const p = o['params']
  const min = known ? minInsertParams(o['type'] as InsertType) : 0
  if (!Array.isArray(p) || p.length < min || (p.length > spec.length && p.length > MAX_FOREIGN_INSERT_PARAMS)) return 'wrong number of parameters'
  for (let i = 0; i < Math.min(spec.length, p.length); i++) {
    const v = p[i]
    if (typeof v !== 'number' || !Number.isFinite(v) || v < spec[i].min || v > spec[i].max) return `parameter ${spec[i].key} out of range`
    if (spec[i].steps && !spec[i].steps!.includes(v)) return `parameter ${spec[i].key} is not one of its choices`
  }
  for (let i = spec.length; i < p.length; i++) {
    const v = p[i]
    if (typeof v !== 'number' || !Number.isFinite(v)) return 'parameter out of range'
  }
  return null
}

/** True when a stored insert needs a build newer than 1.6.10 (a type it does not know, or parameters appended to a known one). */
export function insertGrowsFormat(ins: unknown): boolean {
  if (typeof ins !== 'object' || ins === null) return false
  const o = ins as { type?: unknown; params?: unknown }
  const known = typeof o.type === 'string' ? V1_PARAM_COUNTS[o.type as InsertType] : undefined
  if (known === undefined) return true
  return Array.isArray(o.params) && o.params.length > known
}

/** True when any chain of a saved music section (tracks and master) uses the grown insert format (see insertGrowsFormat). */
export function musicChainsGrowFormat(music: unknown): boolean {
  if (typeof music !== 'object' || music === null) return false
  const m = music as { tracks?: unknown; master?: unknown }
  const lists: unknown[] = []
  if (Array.isArray(m.tracks)) for (const t of m.tracks) if (typeof t === 'object' && t !== null) lists.push((t as { inserts?: unknown }).inserts)
  if (typeof m.master === 'object' && m.master !== null) lists.push((m.master as { inserts?: unknown }).inserts)
  return lists.some((l) => Array.isArray(l) && l.some(insertGrowsFormat))
}

/**
 * The project writer backs a file up before the FIRST save that writes a grown chain format into it (G4 format note (f)):
 * the new music section uses it and the one on disk does not.
 */
export function chainFormatGrowsOnSave(oldMusic: unknown, newMusic: unknown): boolean {
  return musicChainsGrowFormat(newMusic) && !musicChainsGrowFormat(oldMusic)
}

export function chainProblem(list: unknown): string | null {
  if (!Array.isArray(list)) return 'inserts is not a list'
  if (list.length > MAX_INSERTS) return `a chain holds at most ${MAX_INSERTS} inserts`
  const seen = new Set<string>()
  for (const x of list) {
    const p = insertProblem(x)
    if (p) return p
    const id = (x as MusicInsert).id
    if (seen.has(id)) return 'duplicate insert id'
    seen.add(id)
  }
  return null
}

/** The native request for one chain position (an empty position sends type 0; an unavailable insert is sent as an empty, bypassed position). */
export function insertRequest(target: string, pos: number, ins: MusicInsert | null): { type: 'setInsert'; track: string; pos: number; kind: number; bypass: boolean; mix: number; params: number[] } {
  if (ins === null) return { type: 'setInsert', track: target, pos, kind: 0, bypass: false, mix: 1, params: [] }
  if (insertUnavailable(ins)) return { type: 'setInsert', track: target, pos, kind: 0, bypass: true, mix: 1, params: [] }
  return { type: 'setInsert', track: target, pos, kind: INSERT_TYPE_ID[ins.type], bypass: ins.bypass, mix: ins.mix, params: ins.params.slice() }
}

// ---- pure chain edits (each returns a new list or a refusal) ---------------------------------------------------------

export type ChainResult = { ok: true; chain: MusicInsert[] } | { ok: false; reason: string }
const fail = (reason: string): ChainResult => ({ ok: false, reason })

export function addInsert(chain: readonly MusicInsert[], ins: MusicInsert, at = chain.length): ChainResult {
  if (chain.length >= MAX_INSERTS) return fail(`a chain holds at most ${MAX_INSERTS} inserts`)
  if (chain.some((x) => x.id === ins.id)) return fail('an insert with this id exists')
  const p = insertProblem(ins)
  if (p) return fail(p)
  const i = Math.max(0, Math.min(chain.length, at))
  return { ok: true, chain: [...chain.slice(0, i), ins, ...chain.slice(i)] }
}

export function removeInsert(chain: readonly MusicInsert[], id: string): ChainResult {
  return chain.some((x) => x.id === id) ? { ok: true, chain: chain.filter((x) => x.id !== id) } : fail('no such insert')
}

export function moveInsert(chain: readonly MusicInsert[], id: string, to: number): ChainResult {
  const from = chain.findIndex((x) => x.id === id)
  if (from < 0) return fail('no such insert')
  if (!Number.isInteger(to) || to < 0 || to >= chain.length) return fail('position out of range')
  const next = chain.slice()
  const [x] = next.splice(from, 1)
  next.splice(to, 0, x)
  return { ok: true, chain: next }
}

/** Changes bypass, dry/wet and/or parameters (by index) of one insert. */
export function changeInsert(chain: readonly MusicInsert[], id: string, change: { bypass?: boolean; mix?: number; params?: Record<number, number> }): ChainResult {
  const i = chain.findIndex((x) => x.id === id)
  if (i < 0) return fail('no such insert')
  const cur = chain[i]
  if (insertUnavailable(cur)) return fail('this effect was made with a newer version and cannot be changed here')
  const params = fullParams(cur.type, cur.params)
  for (const [k, v] of Object.entries(change.params ?? {})) {
    const idx = Number(k)
    if (!Number.isInteger(idx) || idx < 0 || idx >= params.length) return fail('no such parameter')
    params[idx] = v
  }
  const next: MusicInsert = { ...cur, bypass: change.bypass ?? cur.bypass, mix: change.mix ?? cur.mix, params: canonicalParams(cur.type, params) }
  const p = insertProblem(next)
  if (p) return fail(p)
  return { ok: true, chain: chain.map((x, j) => (j === i ? next : x)) }
}

/** Copies a chain for pasting on another track: new ids from `makeId`, same settings. */
export function copyChain(chain: readonly MusicInsert[], makeId: (index: number) => string): MusicInsert[] {
  return chain.map((x, i) => ({ ...x, id: makeId(i), params: x.params.slice() }))
}

// ---- presets -----------------------------------------------------------------------------------------------------------

export interface InsertPreset {
  /** Stable factory id from `assets/music/presets/inserts` (`factory.*`); optional for forward compatibility. */
  id?: string
  name: string
  type: InsertType
  mix: number
  params: number[]
}

/**
 * Factory presets (read-only data; applying one is a normal undoable chain change).
 * Frozen from `assets/music/presets/inserts/*.json` (`montage-insert-preset`) in bank-index order.
 * Shared code stays I/O-free; `test/presetsLoad.test.ts` checks parity with the authored bank.
 */
export const FACTORY_PRESETS: InsertPreset[] = [
  { id: 'factory.vocalpresence', name: 'Vocal presence', type: 'eq', mix: 1, params: [120, -2, 0.7, 400, 0, 1, 3500, 3, 0.9, 10000, 2, 0.7] },
  { id: 'factory.removerumble', name: 'Remove rumble', type: 'highpass', mix: 1, params: [90, 24] },
  { id: 'factory.gentleleveller', name: 'Gentle leveller', type: 'compressor', mix: 1, params: [-20, 2.5, 20, 200, 10, 0] },
  { id: 'factory.drumglue', name: 'Drum glue', type: 'compressor', mix: 1, params: [-16, 4, 30, 100, 4, 2] },
  { id: 'factory.safemaster', name: 'Safe master ceiling', type: 'limiter', mix: 1, params: [-1, 100, 0] },
  { id: 'factory.noisegate', name: 'Noise gate', type: 'gate', mix: 1, params: [-45, 30, 1, 100, 80, -80] },
  { id: 'factory.slapback', name: 'Slapback', type: 'delay', mix: 0.25, params: [110, 0.15, 5000, 0] },
  { id: 'factory.smallroom', name: 'Small room', type: 'reverb', mix: 0.2, params: [0.25, 0.6, 1] },
  { id: 'factory.largehall', name: 'Large hall', type: 'reverb', mix: 0.3, params: [0.9, 0.4, 1] },
  { id: 'factory.airlift', name: 'Air lift', type: 'eq', mix: 1, params: [80, -1, 0.7, 400, 0, 1, 2500, 0, 1, 12000, 3.5, 0.6] },
  { id: 'factory.telephone', name: 'Telephone', type: 'eq', mix: 1, params: [400, -12, 0.7, 1000, 4, 1.2, 2500, 2, 1, 6000, -10, 0.7] },
  { id: 'factory.lowcut200', name: 'Low cut 200', type: 'highpass', mix: 1, params: [200, 24] },
  { id: 'factory.darken', name: 'Darken', type: 'lowpass', mix: 1, params: [4500, 24] },
  { id: 'factory.vocalcomp', name: 'Vocal compressor', type: 'compressor', mix: 1, params: [-18, 3.5, 8, 90, 8, 3] },
  { id: 'factory.buspunch', name: 'Bus punch', type: 'compressor', mix: 1, params: [-12, 2, 5, 80, 2, 1] },
  { id: 'factory.tighthiss', name: 'Tight hiss gate', type: 'gate', mix: 1, params: [-55, 40, 0.5, 60, 20, -70] },
  { id: 'factory.pingpong', name: 'Ping-pong eighth', type: 'delay', mix: 0.3, params: [250, 0.4, 7000, 1] },
  { id: 'factory.plate', name: 'Bright plate', type: 'reverb', mix: 0.22, params: [0.45, 0.25, 1] },
  // parametricEq (3589c), layout: 6 x [shape, Hz, dB, Q], HP slope + Hz, LP slope + Hz, output dB
  { id: 'factory.peqvocal', name: 'Vocal presence (parametric)', type: 'parametricEq', mix: 1, params: [0, 80, 0, 0.7, 1, 250, -2, 1.2, 1, 1000, 0, 1, 1, 3200, 3, 1, 1, 6000, 0, 1, 3, 11000, 2, 0.7, 18, 90, 0, 18000, 0] },
  { id: 'factory.peqkick', name: 'Kick tighten', type: 'parametricEq', mix: 1, params: [1, 60, 3, 1.2, 1, 350, -4, 1.5, 1, 1000, 0, 1, 1, 3500, 3, 1.2, 1, 6000, 0, 1, 3, 12000, 0, 0.7, 24, 30, 0, 18000, 0] },
  { id: 'factory.peqbass', name: 'Bass clean-up', type: 'parametricEq', mix: 1, params: [2, 80, 0, 0.7, 1, 200, -2, 1, 1, 800, -2, 2, 1, 2500, 1.5, 1, 1, 6000, 0, 1, 3, 12000, 0, 0.7, 24, 35, 12, 9000, 0] },
  { id: 'factory.peqair', name: 'Air', type: 'parametricEq', mix: 1, params: [2, 80, 0, 0.7, 1, 250, 0, 1, 1, 1000, 0, 1, 1, 2500, 0, 1, 1, 5000, 1, 0.8, 3, 10000, 4, 0.7, 0, 30, 0, 18000, 0] },
  { id: 'factory.peqlowcut80', name: 'Low-cut 80 Hz', type: 'parametricEq', mix: 1, params: [2, 80, 0, 0.7, 1, 250, 0, 1, 1, 1000, 0, 1, 1, 2500, 0, 1, 1, 6000, 0, 1, 3, 12000, 0, 0.7, 24, 80, 0, 18000, 0] },
  { id: 'factory.peqtelephone', name: 'Telephone (parametric)', type: 'parametricEq', mix: 1, params: [2, 80, 0, 0.7, 1, 250, 0, 1, 1, 1500, 5, 1.2, 1, 2500, 0, 1, 1, 6000, 0, 1, 3, 12000, 0, 0.7, 24, 400, 24, 3200, 0] },
  // dynamics with appended parameters (3589d), canonical form: compressor + key source, key high-pass Hz, detector;
  // gate + key source, key high-pass Hz, look-ahead ms, hysteresis dB; limiter + peak mode (1 = true peak, ceiling in dBTP)
  { id: 'factory.vocalleveler', name: 'Vocal leveler', type: 'compressor', mix: 1, params: [-22, 3, 15, 150, 8, 3, 0, 80, 1] },
  { id: 'factory.drumbusglue', name: 'Drum bus glue', type: 'compressor', mix: 1, params: [-14, 2, 30, 150, 4, 1.5, 0, 90] },
  { id: 'factory.basseven', name: 'Bass even', type: 'compressor', mix: 1, params: [-20, 4, 20, 120, 6, 2, 0, 0, 1] },
  { id: 'factory.drumgate', name: 'Noise gate (drums)', type: 'gate', mix: 1, params: [-35, 40, 0.1, 80, 30, -60, 0, 150, 2, 4] },
  { id: 'factory.mastertp', name: 'Master limiter -1 dBTP', type: 'limiter', mix: 1, params: [-1, 80, 2, 1] },
  { id: 'factory.streamtp', name: 'Streaming limiter -1 dBTP', type: 'limiter', mix: 1, params: [-1, 200, 0, 1] },
  // delay + sync, note value (6 = 1/4, 10 = 1/8 dotted, 12 = 1/16), right offset %; reverb + pre-delay ms, decay s,
  // low cut Hz, high cut Hz, early share; chorus/flanger in full (rate Hz, depth ms, delay ms, voices | feedback, spread, sync, note)
  { id: 'factory.dlyslap16', name: 'Slap 1/16', type: 'delay', mix: 0.25, params: [110, 0.1, 5000, 0, 1, 12] },
  { id: 'factory.dlyquarter', name: 'Quarter echo', type: 'delay', mix: 0.3, params: [350, 0.35, 6000, 0, 1, 6] },
  { id: 'factory.dlypingpong8d', name: 'Ping-pong 1/8 dotted', type: 'delay', mix: 0.3, params: [375, 0.45, 7000, 1, 1, 10] },
  { id: 'factory.rvbroom', name: 'Small room (0.6 s)', type: 'reverb', mix: 0.2, params: [0.3, 0.5, 1, 5, 0.6, 120, 9000, 0.5] },
  { id: 'factory.rvbplate', name: 'Plate-ish', type: 'reverb', mix: 0.22, params: [0.5, 0.15, 1, 15, 1.8, 150, 0, 0.15] },
  { id: 'factory.rvbhall', name: 'Large hall (3.5 s)', type: 'reverb', mix: 0.28, params: [0.9, 0.4, 1, 35, 3.5, 100, 8000, 0.3] },
  { id: 'factory.vocalchorus', name: 'Vocal chorus', type: 'chorus', mix: 0.35, params: [0.6, 2.5, 18, 3, 1, 0, 0] },
  { id: 'factory.jetflanger', name: 'Jet flanger', type: 'flanger', mix: 0.5, params: [0.12, 4, 1.5, 0.8, 0.6, 0, 0] },
  // saturation: mode (0 soft, 1 tape, 2 tube, 3 hard), drive dB, tone dB, output dB, auto gain, oversampling;
  // utility: gain dB, balance %, width %, invert L, invert R, mono, swap, DC filter
  { id: 'factory.satwarmth', name: 'Gentle warmth', type: 'saturation', mix: 1, params: [1, 4, -1, 0, 1, 2] },
  { id: 'factory.sattapeglue', name: 'Tape glue', type: 'saturation', mix: 1, params: [1, 9, -2, 0, 1, 2] },
  { id: 'factory.satguitar', name: 'Drive guitar', type: 'saturation', mix: 1, params: [2, 24, 2, -6, 0, 4] },
  { id: 'factory.utilmonocheck', name: 'Mono check', type: 'utility', mix: 1, params: [0, 0, 100, 0, 0, 1, 0, 0] },
  { id: 'factory.utilwide150', name: 'Wide 150%', type: 'utility', mix: 1, params: [0, 0, 150, 0, 0, 0, 0, 0] },
  // convolution reverb: IR (0 small room, 1 studio room, 2 concert hall, 3 cathedral, 4 plate, 5 spring), pre-delay ms, decay
  // trim %, width %, low cut Hz, high cut Hz, output dB, IR source (0 built-in)
  { id: 'factory.convvocalroom', name: 'Vocal room', type: 'convReverb', mix: 0.18, params: [1, 10, 100, 100, 150, 10000, 0, 0] },
  { id: 'factory.convdrumroom', name: 'Drum room', type: 'convReverb', mix: 0.25, params: [0, 0, 100, 120, 80, 12000, 0, 0] },
  { id: 'factory.convhall', name: 'Concert hall', type: 'convReverb', mix: 0.25, params: [2, 25, 100, 100, 100, 9000, 0, 0] },
  { id: 'factory.convplate', name: 'Vocal plate', type: 'convReverb', mix: 0.22, params: [4, 20, 80, 100, 200, 0, 0, 0] },
  { id: 'factory.convcathedral', name: 'Cathedral (long)', type: 'convReverb', mix: 0.3, params: [3, 40, 100, 130, 120, 8000, -2, 0] },
  { id: 'factory.convspring', name: 'Guitar spring', type: 'convReverb', mix: 0.3, params: [5, 0, 100, 60, 150, 0, 0, 0] },
  // amp: voicing (0 clean, 1 crunch, 2 lead, 3 bass DI), gain dB, bass, mid, treble dB, tightness Hz, level dB, oversampling;
  // cabinet: model (0 open 1x12, 1 combo 2x12, 2 closed 4x12, 3 bass 1x15, 4 bass 8x10), mic brightness dB, level dB
  { id: 'factory.ampclean', name: 'Clean amp', type: 'amp', mix: 1, params: [0, 6, 1, 0, 2, 60, -4, 2] },
  { id: 'factory.ampcrunch', name: 'Crunch amp', type: 'amp', mix: 1, params: [1, 20, 1, -1, 2, 80, -6, 2] },
  { id: 'factory.amplead', name: 'Lead amp', type: 'amp', mix: 1, params: [2, 32, 0, 2, 1, 110, -8, 4] },
  { id: 'factory.ampbassdi', name: 'Bass DI drive', type: 'amp', mix: 1, params: [3, 10, 2, 0, 0, 35, -5, 2] },
  { id: 'factory.cabopen', name: 'Open 1x12 cabinet', type: 'cabinet', mix: 1, params: [0, 0, 0] },
  { id: 'factory.cabclosed', name: 'Closed 4x12 cabinet', type: 'cabinet', mix: 1, params: [2, 0, 0] },
  { id: 'factory.cabbass', name: 'Bass 8x10 cabinet', type: 'cabinet', mix: 1, params: [4, 0, 0] },
  // de-esser: frequency Hz, threshold dB, range dB, release ms, mode (0 split, 1 wideband), listen
  { id: 'factory.deessvoice', name: 'Voice de-ess', type: 'deEsser', mix: 1, params: [6500, -32, 6, 60, 0, 0] },
  { id: 'factory.deesshigh', name: 'Bright voice de-ess', type: 'deEsser', mix: 1, params: [8000, -36, 8, 50, 0, 0] },
  { id: 'factory.deessgentle', name: 'Gentle wideband de-ess', type: 'deEsser', mix: 1, params: [5500, -28, 4, 80, 1, 0] },
  // multiband: bands, crossovers 1..4 Hz, then per band threshold dB, ratio, attack ms, release ms, gain dB; look-ahead ms, output dB
  { id: 'factory.mbglue', name: 'Mix bus glue (3 bands)', type: 'multiband', mix: 1, params: [3, 120, 2500, 6000, 12000, -24, 2, 30, 250, 0, -22, 2, 15, 150, 0, -24, 2, 8, 100, 0, -20, 2, 5, 100, 0, -20, 2, 3, 80, 0, 0, 0] },
  { id: 'factory.mbvocal', name: 'Vocal smoother (4 bands)', type: 'multiband', mix: 1, params: [4, 200, 1200, 5000, 12000, -30, 1.5, 20, 200, 0, -24, 2.5, 8, 120, 0, -28, 3, 3, 80, 0, -30, 4, 1, 60, -1, -20, 2, 3, 80, 0, 0, 0] },
  { id: 'factory.mbmaster', name: 'Master 5 bands (look-ahead)', type: 'multiband', mix: 1, params: [5, 90, 400, 2500, 8000, -18, 2, 30, 300, 0, -18, 1.8, 20, 200, 0, -18, 1.6, 10, 150, 0, -20, 2, 5, 100, 0, -22, 2, 3, 80, 0, 2, 0] },
]

/** Preset file version for a preset (G4 format note (e)): 2 when it uses a type or parameters a 1.6.10 build does not know. */
export const presetFileVersion = (p: { type: string; params: readonly number[] }): 1 | 2 => (insertGrowsFormat(p) ? 2 : 1)

// ---- built-in parameter automation (3589g) --------------------------------------------------------------------------------
// A lane stores 0..1; the engine gets the parameter's own unit. Frequencies and times whose range spans a decade or more map
// logarithmically (equal lane height = equal ratio), everything else linearly. Choices snap to the nearest step.

/**
 * True when a parameter may carry an automation lane: continuous parameters, and choices the table marks `automatable`.
 * Mode switches and choices that change the latency (look-ahead, oversampling, tempo sync) are left out.
 */
export const paramAutomatable = (s: ParamSpec): boolean => s.automatable === true || (s.automatable === undefined && !s.steps)
/** True when the parameter's lane maps logarithmically (see paramToNorm). */
export const paramLogScaled = (s: ParamSpec): boolean => s.min > 0 && (s.unit === 'Hz' || s.unit === 'ms' || s.unit === 's') && s.max / s.min >= 10

/** Index of parameter `key` in the type's table, or -1. */
export const insertParamIndex = (type: InsertType, key: string): number => INSERT_PARAMS[type].findIndex((p) => p.key === key)

/** Parameter value (its unit, min..max) -> lane value 0..1. Out-of-range input is clamped to the ends. */
export function paramToNorm(s: ParamSpec, v: number): number {
  if (!(s.max > s.min)) return 0
  const x = Math.min(s.max, Math.max(s.min, v))
  const t = paramLogScaled(s) ? Math.log(x / s.min) / Math.log(s.max / s.min) : (x - s.min) / (s.max - s.min)
  return Math.min(1, Math.max(0, t))
}

/** Lane value 0..1 -> parameter value in its unit (exactly min at 0 and max at 1; choices snap to the nearest step). */
export function normToParam(s: ParamSpec, n: number): number {
  const t = Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0))
  let v = t === 0 ? s.min : t === 1 ? s.max : paramLogScaled(s) ? s.min * Math.pow(s.max / s.min, t) : s.min + (s.max - s.min) * t
  v = Math.min(s.max, Math.max(s.min, v))
  if (s.steps && s.steps.length > 0) {
    let best = s.steps[0]
    for (const st of s.steps) if (Math.abs(st - v) < Math.abs(best - v)) best = st
    v = best
  }
  return v
}

/** A preset stored with fewer parameters (a version 1 file) applies with the defaults for the rest; stored canonically. */
export function applyPreset(id: string, preset: InsertPreset): MusicInsert {
  return { id, type: preset.type, bypass: false, mix: preset.mix, params: canonicalParams(preset.type, preset.params) }
}

// ---- user presets (3589g) --------------------------------------------------------------------------------------------------
// The user's own presets live in one per-profile store (src/main/insertPresets.ts writes it, sealed while the profile is
// protected). A single preset travels as a `montage-insert-preset` file (G4 format note (e)). Both are untrusted input:
// size-capped, schema- and range-checked with the insert rules, never clamped and never partially applied.

/** Most bytes of one `montage-insert-preset` file. */
export const MAX_PRESET_FILE_BYTES = 64 * 1024
export const USER_PRESET_CAPS = { presets: 1000, name: 80 } as const
/** Newest preset file version this build reads (1: 1.6.10 types and parameters only; 2: uses newer ones). */
export const PRESET_FILE_VERSION = 2
export const PRESET_NEWER_MESSAGE = 'This preset was made with a newer version of Montage Mirage and cannot be used here.'

/** A user preset: an id unique in the store (never `factory.*`), a display name, and the insert settings. */
export interface UserInsertPreset { id: string; name: string; type: InsertType; mix: number; params: number[] }
export interface InsertPresetStore { format: 'montage-insert-presets'; version: 1; presets: UserInsertPreset[] }
export const emptyInsertPresetStore = (): InsertPresetStore => ({ format: 'montage-insert-presets', version: 1, presets: [] })

const presetName = (n: unknown): string | null => {
  if (typeof n !== 'string') return null
  const t = n.trim()
  // eslint-disable-next-line no-control-regex
  return t.length >= 1 && t.length <= USER_PRESET_CAPS.name && !/[\u0000-\u001f\u007f]/.test(t) ? t : null
}

/** Why a preset body (type, mix, params) is not usable here, or null. Types or parameters from a newer build are refused. */
function presetBodyProblem(x: Record<string, unknown>): string | null {
  if (!isKnownInsertType(x.type)) return PRESET_NEWER_MESSAGE
  if (Array.isArray(x.params) && x.params.length > INSERT_PARAMS[x.type].length) return PRESET_NEWER_MESSAGE
  return insertProblem({ id: 'preset', type: x.type, bypass: false, mix: x.mix, params: x.params })
}

/** A valid store (fresh copy) or null. Ids are unique and never factory ids; names valid; every body passes the insert rules. */
export function parseInsertPresetStore(raw: unknown): InsertPresetStore | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const o = raw as Record<string, unknown>
  if (o.format !== 'montage-insert-presets' || o.version !== 1 || !Array.isArray(o.presets) || o.presets.length > USER_PRESET_CAPS.presets) return null
  const seen = new Set<string>()
  const out: UserInsertPreset[] = []
  for (const p of o.presets as unknown[]) {
    if (typeof p !== 'object' || p === null || Array.isArray(p)) return null
    const r = p as Record<string, unknown>
    const name = presetName(r.name)
    if (!isId(r.id) || r.id.startsWith('factory.') || seen.has(r.id) || name === null || name !== r.name || presetBodyProblem(r)) return null
    seen.add(r.id)
    out.push({ id: r.id, name, type: r.type as InsertType, mix: r.mix as number, params: (r.params as number[]).slice() })
  }
  return { format: 'montage-insert-presets', version: 1, presets: out }
}

export type PresetStoreResult = { ok: true; store: InsertPresetStore } | { ok: false; reason: string }

/** Saves the settings of `ins` as a new user preset `id` named `name` (the insert's canonical parameters). */
export function addUserPreset(store: InsertPresetStore, id: string, name: string, ins: Pick<MusicInsert, 'type' | 'mix' | 'params'>): PresetStoreResult {
  const n = presetName(name)
  if (n === null) return { ok: false, reason: `A preset name has 1 to ${USER_PRESET_CAPS.name} characters.` }
  if (!isId(id) || id.startsWith('factory.') || store.presets.some((p) => p.id === id)) return { ok: false, reason: 'That preset id cannot be used.' }
  if (store.presets.length >= USER_PRESET_CAPS.presets) return { ok: false, reason: `At most ${USER_PRESET_CAPS.presets} presets can be saved.` }
  const body = { type: ins.type, mix: ins.mix, params: isKnownInsertType(ins.type) ? canonicalParams(ins.type, ins.params) : ins.params }
  const p = presetBodyProblem(body)
  if (p) return { ok: false, reason: p }
  return { ok: true, store: { ...store, presets: [...store.presets, { id, name: n, type: body.type, mix: body.mix, params: body.params.slice() }] } }
}

/** Renames a user preset. Factory presets are read-only (they are not in the store). */
export function renameUserPreset(store: InsertPresetStore, id: string, name: string): PresetStoreResult {
  const n = presetName(name)
  if (n === null) return { ok: false, reason: `A preset name has 1 to ${USER_PRESET_CAPS.name} characters.` }
  if (!store.presets.some((p) => p.id === id)) return { ok: false, reason: id.startsWith('factory.') ? 'Factory presets cannot be changed.' : 'That preset is not there.' }
  return { ok: true, store: { ...store, presets: store.presets.map((p) => (p.id === id ? { ...p, name: n } : p)) } }
}

export function deleteUserPreset(store: InsertPresetStore, id: string): PresetStoreResult {
  if (!store.presets.some((p) => p.id === id)) return { ok: false, reason: id.startsWith('factory.') ? 'Factory presets cannot be deleted.' : 'That preset is not there.' }
  return { ok: true, store: { ...store, presets: store.presets.filter((p) => p.id !== id) } }
}

/** The `montage-insert-preset` file text for one preset (version 1 when a 1.6.10 build can read it, else 2). */
export function presetFileText(p: { name: string; type: InsertType; mix: number; params: readonly number[] }): string {
  const params = canonicalParams(p.type, p.params)
  return JSON.stringify({ format: 'montage-insert-preset', version: presetFileVersion({ type: p.type, params }), name: p.name, type: p.type, mix: p.mix, params }, null, 2)
}

export type PresetFileResult = { ok: true; preset: InsertPreset } | { ok: false; reason: string }

/**
 * Reads one `montage-insert-preset` file (`bytes` = its size on disk, checked before parsing). Refused with a message, never
 * clamped or partially applied: too large, not JSON, wrong format, a newer version / type / parameter count, values out of range.
 */
export function parsePresetFile(text: string, bytes = new TextEncoder().encode(text).length): PresetFileResult {
  const bad = (reason: string): PresetFileResult => ({ ok: false, reason })
  if (bytes > MAX_PRESET_FILE_BYTES) return bad('This preset file is too large (at most 64 KB).')
  let raw: unknown
  try {
    raw = JSON.parse(text.replace(/^﻿/, ''))
  } catch {
    return bad('This file is not a Montage Mirage effect preset.')
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return bad('This file is not a Montage Mirage effect preset.')
  const o = raw as Record<string, unknown>
  if (o.format !== 'montage-insert-preset') return bad('This file is not a Montage Mirage effect preset.')
  if (!Number.isInteger(o.version) || (o.version as number) < 1) return bad('This preset file is damaged (bad version).')
  if ((o.version as number) > PRESET_FILE_VERSION) return bad(PRESET_NEWER_MESSAGE)
  const p = presetBodyProblem(o)
  if (p) return bad(p === PRESET_NEWER_MESSAGE ? p : `This preset cannot be used: ${p}.`)
  const name = o.name === undefined ? 'Imported preset' : presetName(o.name)
  if (name === null) return bad(`This preset cannot be used: the name must have 1 to ${USER_PRESET_CAPS.name} characters.`)
  return { ok: true, preset: { name, type: o.type as InsertType, mix: o.mix as number, params: canonicalParams(o.type as InsertType, o.params as number[]) } }
}
