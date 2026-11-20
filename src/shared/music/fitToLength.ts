/**
 * R14 "Fit to length": shorten or extend a song to a target length by jumping between phrase boundaries. Pure: no I/O,
 * no clock, never on the real-time audio thread (the caller runs it in a job on decoded samples).
 *
 * Only the form allowed by planning/legal/PATENT-CHECKLIST.md section E is built here:
 * - phrase-locked RULES: bars come from the detected (or corrected) bar starts, phrases are 4 or 8 bars;
 * - a jump goes only from one phrase boundary to another whose detected chord is the same and whose bar level is within
 *   `levelThresholdDb` (hard filters, not weights);
 * - the user's must-keep regions (pins) are never skipped; the first and the last phrase (intro / outro) are always kept;
 * - shortening uses one or two skips, extending one loop (repeated) or two loops; the candidates that pass the rules are
 *   ranked by ONE number only, how far their length is from the target. There is no weighted multi-term cost and no
 *   dynamic-programming / shortest-path search;
 * - 3-4 variations are offered; seams are equal-power crossfades (the engine's own `fadeGainAt` curve).
 * Prior art cited for the method: Foote 1999/2000 (self-similarity, audio summarisation), Lamere 2012 (Infinite Jukebox).
 *
 * A plan is a list of seams (leave the source at `out`, continue at `in`). `planClips` turns it into clips (sample
 * positions, fades); the Music Studio timeline, the montage music list and the reference renderer `renderFit` all use
 * those same clips, so preview and export play exactly what the planner described.
 */
import { fadeGainAt } from './clipGain'
import type { ChordQuality } from './musicDetect'

export interface FitChord {
  startSample: number
  endSample: number
  root: number | null
  quality: ChordQuality | null
}

export interface FitInput {
  sampleRate: number
  lengthSamples: number
  /** Sorted bar-start samples (detected or corrected). */
  downbeats: readonly number[]
  chords: readonly FitChord[]
  /** RMS level (dBFS) of the bar starting at each downbeat; same length as `downbeats` (see `barLevelsDb`). */
  barLevelsDb: readonly number[]
  /** Source regions [start, end) the user marked must-keep. */
  pins?: readonly { start: number; end: number }[]
}

export interface FitOptions {
  /** Max level difference (dB) between the two bars of a jump. */
  levelThresholdDb?: number
  /** Crossfade length in samples (default: half a beat, at most 120 ms, at least 10 ms). */
  crossfade?: number
  /** Fade-out at the end when the plan is longer than the target (default 2 s, at most a quarter of the target). */
  endFade?: number
  /** Variations returned (1..4, default 4). */
  count?: number
  /** Phrase lengths in bars to try (default [4, 8]). */
  phraseBars?: readonly number[]
  /** Filled with the number of candidate plans weighed (tests: the cost bound). */
  stats?: { candidates: number }
}

export interface FitSeam {
  /** Source sample where playback leaves (a phrase boundary). */
  out: number
  /** Source sample where playback continues (a phrase boundary with the same chord). */
  in: number
}

export type FitEnding = 'exact' | 'fade' | 'silence'

export interface FitPlan {
  sampleRate: number
  sourceLength: number
  targetSamples: number
  seams: FitSeam[]
  crossfade: number
  /** Length of the edited song before the ending is applied. */
  planLength: number
  /** exact: within 10 ms; fade: longer, faded out at the target; silence: shorter, silence to the target. */
  ending: FitEnding
  endFade: number
  /** Short neutral description, e.g. "2 cuts" or "Repeat ×3". */
  label: string
  phraseBars: number
}

export interface FitClip {
  /** Output sample where the clip starts. */
  start: number
  sourceStart: number
  length: number
  fadeIn: number
  fadeOut: number
}

/**
 * `maxBoundaries`: phrase boundaries a plan may jump between (evenly spread when there are more: dense or hand-edited
 * beats); `maxPairScan`: above this many loops, two-loop plans use a sorted search instead of every pair (M1 cost bound).
 */
export const FIT_LIMITS = { maxRepeats: 64, maxSeams: 64, exactToleranceSec: 0.01, maxBoundaries: 200, maxPairScan: 400 } as const

/** At most `max` items of `list`, evenly spread and in order (all of them when it is short enough). */
function spread<T>(list: T[], max: number): T[] {
  if (list.length <= max) return list
  return Array.from({ length: max }, (_, k) => list[Math.round((k * (list.length - 1)) / (max - 1))])
}

export class FitError extends Error {}
const fail = (m: string): never => {
  throw new FitError(m)
}

/** RMS level in dBFS of each bar (from its downbeat to the next one, or to the end). Silence gives -120. */
export function barLevelsDb(channels: readonly ArrayLike<number>[], downbeats: readonly number[], lengthSamples: number): number[] {
  return downbeats.map((d, i) => {
    const end = Math.min(lengthSamples, i + 1 < downbeats.length ? downbeats[i + 1] : lengthSamples)
    let sum = 0
    let n = 0
    for (const ch of channels) {
      const e = Math.min(end, ch.length)
      for (let k = Math.max(0, d); k < e; k++) sum += ch[k] * ch[k]
      n += Math.max(0, e - Math.max(0, d))
    }
    const ms = n > 0 ? sum / n : 0
    return ms > 1e-12 ? Math.max(-120, 10 * Math.log10(ms)) : -120
  })
}

function chordAt(chords: readonly FitChord[], s: number): string {
  for (const c of chords) if (s >= c.startSample && s < c.endSample) return c.root === null || c.quality === null ? 'none' : `${c.root}:${c.quality}`
  return 'none'
}

function median(xs: number[]): number {
  if (!xs.length) return 0
  const s = [...xs].sort((a, b) => a - b)
  return s[s.length >> 1]
}

/** Default crossfade: half a beat (bar / beats per bar estimated as a quarter bar), clamped to 10..120 ms. */
export function defaultCrossfade(input: Pick<FitInput, 'sampleRate' | 'downbeats'>): number {
  const bars = input.downbeats.slice(1).map((d, i) => d - input.downbeats[i])
  const beat = median(bars) / 4
  const sr = input.sampleRate
  return Math.round(Math.max(0.01 * sr, Math.min(0.12 * sr, beat > 0 ? beat / 2 : 0.12 * sr)))
}

interface Boundary {
  at: number
  chord: string
  level: number
}

function boundaries(input: FitInput, bars: number): Boundary[] {
  const out: Boundary[] = []
  for (let i = 0; i < input.downbeats.length; i += bars) {
    const at = input.downbeats[i]
    if (at <= 0 || at >= input.lengthSamples) continue
    out.push({ at, chord: chordAt(input.chords, at), level: input.barLevelsDb[i] ?? -120 })
  }
  return out
}

function overlapsPin(pins: readonly { start: number; end: number }[], a: number, b: number): boolean {
  return pins.some((p) => p.start < b && p.end > a)
}

function validateInput(input: FitInput, targetSamples: number): void {
  if (!(input.sampleRate > 0) || !Number.isSafeInteger(input.lengthSamples) || input.lengthSamples <= 0) fail('the song has no audio')
  if (!Number.isSafeInteger(targetSamples) || targetSamples <= 0) fail('the target length must be above zero')
  if (input.barLevelsDb.length !== input.downbeats.length) fail('bar levels do not match the bars')
  for (let i = 1; i < input.downbeats.length; i++) if (!(input.downbeats[i] > input.downbeats[i - 1])) fail('bar starts must be increasing')
  for (const p of input.pins ?? []) if (!(p.end > p.start)) fail('a must-keep region is empty')
}

/** Output clips of a plan, in play order. Crossfades are centred on the seams; the ending is applied to the last clips. */
export function planClips(plan: FitPlan): FitClip[] {
  const x = plan.crossfade
  const h1 = Math.floor(x / 2)
  const h2 = x - h1
  const segs: { from: number; to: number }[] = []
  let from = 0
  for (const s of plan.seams) {
    segs.push({ from, to: s.out })
    from = s.in
  }
  segs.push({ from, to: plan.sourceLength })
  const clips: FitClip[] = []
  let at = 0
  segs.forEach((g, i) => {
    const first = i === 0
    const last = i === segs.length - 1
    const pre = first ? 0 : h1
    const post = last ? 0 : h2
    clips.push({ start: at - pre, sourceStart: g.from - pre, length: g.to - g.from + pre + post, fadeIn: first ? 0 : x, fadeOut: last ? 0 : x })
    at += g.to - g.from
  })
  const T = plan.targetSamples
  if (plan.planLength <= T) return clips
  // Longer than the target: every clip ends by the target; the clip(s) still playing there fade out.
  const out: FitClip[] = []
  for (const c of clips) {
    if (c.start >= T) continue
    if (c.start + c.length <= T - plan.endFade) {
      out.push(c)
      continue
    }
    const length = Math.min(c.length, T - c.start)
    const fadeIn = Math.min(c.fadeIn, length)
    const endsNaturally = c.start + c.length <= T
    const fadeOut = Math.min(length - fadeIn, Math.max(endsNaturally ? c.fadeOut : 0, plan.endFade - (T - (c.start + length))))
    out.push({ ...c, length, fadeIn, fadeOut: Math.max(0, fadeOut) })
  }
  return out
}

/** Checks a plan's seams against the source: every segment at least one crossfade long, crossfades inside the source. */
export function planIsValid(plan: FitPlan): boolean {
  const x = plan.crossfade
  const h1 = Math.floor(x / 2)
  const h2 = x - h1
  if (plan.seams.length > FIT_LIMITS.maxSeams) return false
  let from = 0
  for (const s of plan.seams) {
    if (s.out - from < x) return false
    if (s.out + h2 > plan.sourceLength || s.in - h1 < 0) return false
    from = s.in
  }
  return plan.sourceLength - from >= x
}

/** Length of the edited song: each seam removes (skip forward) or adds (jump back) the distance between its points. */
function lengthOf(seams: readonly FitSeam[], sourceLength: number): number {
  let total = sourceLength
  for (const s of seams) total += s.out - s.in
  return total
}

/** The ending for a plan length: within 10 ms = exact (a 10 ms fade or silence pads it), longer = fade, shorter = silence. */
function endingOf(planLength: number, targetSamples: number, sampleRate: number, endFade: number): { ending: FitEnding; endFade: number } {
  const tol = Math.max(1, Math.round(FIT_LIMITS.exactToleranceSec * sampleRate))
  const d = planLength - targetSamples
  if (Math.abs(d) <= tol) return { ending: 'exact', endFade: d > 0 ? tol : 0 }
  return d > 0 ? { ending: 'fade', endFade } : { ending: 'silence', endFade: 0 }
}

function finish(input: FitInput, targetSamples: number, seams: FitSeam[], crossfade: number, endFade: number, label: string, phraseBars: number): FitPlan {
  const planLength = lengthOf(seams, input.lengthSamples)
  return { sampleRate: input.sampleRate, sourceLength: input.lengthSamples, targetSamples, seams, crossfade, planLength, ...endingOf(planLength, targetSamples, input.sampleRate, endFade), label, phraseBars }
}

interface Candidate {
  seams: FitSeam[]
  label: string
  phraseBars: number
  /** Plan length minus target (samples): the only ranking number. */
  error: number
}

/**
 * Up to `count` plans that fit the song to `targetSamples`, best first (smallest length error; ties: ending on the
 * song's own end, then fewer seams, then the earlier first seam). The unchanged song is returned when no jump is
 * allowed or needed. Throws `FitError` with a user-facing reason when the input cannot be planned.
 */
export function fitToLength(input: FitInput, targetSamples: number, opts: FitOptions = {}): FitPlan[] {
  validateInput(input, targetSamples)
  const sr = input.sampleRate
  const threshold = opts.levelThresholdDb ?? 3
  const crossfade = Math.max(0, Math.round(opts.crossfade ?? defaultCrossfade(input)))
  const endFade = Math.max(1, Math.round(Math.min(opts.endFade ?? 2 * sr, targetSamples / 4)))
  const count = Math.max(1, Math.min(4, Math.round(opts.count ?? 4)))
  const pins = input.pins ?? []
  const delta = targetSamples - input.lengthSamples
  const cands: Candidate[] = []
  const add = (seams: FitSeam[], label: string, phraseBars: number): void => {
    cands.push({ seams, label, phraseBars, error: lengthOf(seams, input.lengthSamples) - targetSamples })
  }
  add([], 'Unchanged', 0)

  for (const bars of opts.phraseBars ?? [4, 8]) {
    if (!Number.isInteger(bars) || bars < 1) continue
    // The first and last phrase are the intro and outro: jumps use only the boundaries strictly between them.
    const all = boundaries(input, bars)
    const b = spread(all.slice(1, -1), FIT_LIMITS.maxBoundaries)
    if (b.length < 2) continue
    const ok = (i: number, j: number): boolean => b[i].chord === b[j].chord && Math.abs(b[i].level - b[j].level) <= threshold
    if (delta < 0) {
      const skips: { i: number; j: number; removed: number }[] = []
      for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) if (ok(i, j) && !overlapsPin(pins, b[i].at, b[j].at)) skips.push({ i, j, removed: b[j].at - b[i].at })
      const need = -delta
      for (const s of skips) add([{ out: b[s.i].at, in: b[s.j].at }], '1 cut', bars)
      // Two skips: for each first skip, the few later skips whose length best covers the rest (sorted search, no DP).
      const byLen = [...skips].sort((p, q) => p.removed - q.removed)
      for (const a of skips) {
        const rest = need - a.removed
        if (rest <= 0) continue
        let lo = 0
        let hi = byLen.length
        while (lo < hi) {
          const m = (lo + hi) >> 1
          if (byLen[m].removed < rest) lo = m + 1
          else hi = m
        }
        for (let k = Math.max(0, lo - 3); k < Math.min(byLen.length, lo + 3); k++) {
          const c = byLen[k]
          if (c.i <= a.j) continue
          add([{ out: b[a.i].at, in: b[a.j].at }, { out: b[c.i].at, in: b[c.j].at }], '2 cuts', bars)
        }
      }
    } else if (delta > 0) {
      const loops: { i: number; j: number; added: number }[] = []
      for (let i = 0; i < b.length; i++) for (let j = 0; j < i; j++) if (ok(i, j)) loops.push({ i, j, added: b[i].at - b[j].at })
      for (const l of loops) {
        const base = Math.floor(delta / l.added)
        for (const k of [base, base + 1]) {
          if (k < 1 || k > FIT_LIMITS.maxRepeats) continue
          const seam = { out: b[l.i].at, in: b[l.j].at }
          add(Array.from({ length: k }, () => ({ ...seam })), k === 1 ? '1 repeat' : `Repeat ×${k}`, bars)
        }
      }
      if (loops.length <= FIT_LIMITS.maxPairScan) {
        for (const p of loops) {
          for (const q of loops) {
            if (q.j <= p.j || q.i <= p.i) continue
            add([{ out: b[p.i].at, in: b[p.j].at }, { out: b[q.i].at, in: b[q.j].at }], '2 repeats', bars)
          }
        }
      } else {
        // M1: many matching boundaries (a one-chord loop song): for each first loop, only the few later loops whose
        // length best covers the rest (sorted search, like two cuts) instead of every pair.
        const byLen = [...loops].sort((p, q) => p.added - q.added)
        for (const p of loops) {
          const rest = delta - p.added
          if (rest <= 0) continue
          let lo = 0
          let hi = byLen.length
          while (lo < hi) {
            const m = (lo + hi) >> 1
            if (byLen[m].added < rest) lo = m + 1
            else hi = m
          }
          for (let k = Math.max(0, lo - 3); k < Math.min(byLen.length, lo + 3); k++) {
            const q = byLen[k]
            if (q.j <= p.j || q.i <= p.i) continue
            add([{ out: b[p.i].at, in: b[p.j].at }, { out: b[q.i].at, in: b[q.j].at }], '2 repeats', bars)
          }
        }
      }
    }
  }

  if (opts.stats) opts.stats.candidates = cands.length
  const sig = (c: Candidate): string => c.seams.map((s) => `${s.out}>${s.in}`).join(',')
  cands.sort((p, q) => {
    const d = Math.abs(p.error) - Math.abs(q.error)
    if (d !== 0) return d
    // Equal distance: prefer ending on the song's own end (shorter, then silence) over fading it out.
    if ((p.error <= 0) !== (q.error <= 0)) return p.error <= 0 ? -1 : 1
    if (p.seams.length !== q.seams.length) return p.seams.length - q.seams.length
    return (p.seams[0]?.out ?? 0) - (q.seams[0]?.out ?? 0)
  })
  const seen = new Set<string>()
  const firstSeams = new Set<string>()
  const out: FitPlan[] = []
  // Two passes: first variations that start their edit somewhere new, then any remaining distinct ones.
  for (const pass of [0, 1]) {
    for (const c of cands) {
      if (out.length >= count) break
      const key = sig(c)
      if (seen.has(key)) continue
      const first = c.seams.length ? `${c.seams[0].out}>${c.seams[0].in}` : ''
      if (pass === 0 && firstSeams.has(first)) continue
      const plan = finish(input, targetSamples, c.seams, crossfade, endFade, c.label, c.phraseBars)
      if (!planIsValid(plan)) continue
      seen.add(key)
      firstSeams.add(first)
      out.push(plan)
    }
  }
  return out
}

/**
 * Moves seam `index` by `beatsDelta` beats: both its `out` and `in` move to the beat that many beats away in `beats`
 * (sorted source beat samples). Returns null when the move leaves the beat list or makes the plan invalid. The ending is
 * recomputed from the new length.
 */
export function nudgeSeam(plan: FitPlan, beats: readonly number[], index: number, beatsDelta: number): FitPlan | null {
  const seam = plan.seams[index]
  if (!seam || !Number.isInteger(beatsDelta) || beatsDelta === 0) return null
  const move = (s: number): number | null => {
    let k = 0
    let best = Infinity
    beats.forEach((b, i) => {
      if (Math.abs(b - s) < best) {
        best = Math.abs(b - s)
        k = i
      }
    })
    const t = beats[k + beatsDelta]
    return t === undefined ? null : t
  }
  const out = move(seam.out)
  const inn = move(seam.in)
  if (out === null || inn === null) return null
  const seams = plan.seams.map((s, i) => (i === index ? { out, in: inn } : s))
  const planLength = lengthOf(seams, plan.sourceLength)
  const endFade = Math.max(1, Math.round(Math.min(2 * plan.sampleRate, plan.targetSamples / 4)))
  const next: FitPlan = { ...plan, seams, planLength, ...endingOf(planLength, plan.targetSamples, plan.sampleRate, endFade) }
  return planIsValid(next) ? next : null
}

/**
 * The same plan at another sample rate (e.g. made at a Library item's 44.1 kHz, applied to a 48 kHz Music Studio
 * section). Seams and the target are rounded to the nearest sample; the crossfade and end fade keep their length in
 * time. `sourceLength` (in the new rate) overrides the rounded source length, so the plan matches the clip exactly.
 * Returns null when the rescaled plan is no longer valid. Additive helper: the planning rules are unchanged.
 */
export function rescalePlan(plan: FitPlan, sampleRate: number, sourceLength?: number): FitPlan | null {
  if (!(sampleRate > 0)) return null
  if (sampleRate === plan.sampleRate && (sourceLength === undefined || sourceLength === plan.sourceLength)) return plan
  const k = sampleRate / plan.sampleRate
  const r = (s: number): number => Math.round(s * k)
  const len = sourceLength ?? r(plan.sourceLength)
  if (!Number.isSafeInteger(len) || len <= 0) return null
  const seams = plan.seams.map((s) => ({ out: Math.min(len, r(s.out)), in: Math.min(len, r(s.in)) }))
  const targetSamples = Math.max(1, r(plan.targetSamples))
  const planLength = lengthOf(seams, len)
  const endFade = Math.max(1, r(plan.endFade))
  const next: FitPlan = { ...plan, sampleRate, sourceLength: len, targetSamples, seams, crossfade: r(plan.crossfade), planLength, ...endingOf(planLength, targetSamples, sampleRate, endFade) }
  return planIsValid(next) ? next : null
}

/**
 * Reference render of a plan: exactly `targetSamples` per channel, the clips from `planClips` mixed with the engine's
 * fade curve (equal power at seams and at the fade-out ending). Used by tests and the offline-parity check.
 */
export function renderFit(channels: readonly ArrayLike<number>[], plan: FitPlan): Float32Array[] {
  const clips = planClips(plan)
  return channels.map((src) => {
    const out = new Float32Array(plan.targetSamples)
    for (const c of clips) {
      for (let k = 0; k < c.length; k++) {
        const o = c.start + k
        if (o < 0 || o >= out.length) continue
        const s = c.sourceStart + k
        if (s < 0 || s >= src.length) continue
        out[o] += src[s] * fadeGainAt(k, c.length, c.fadeIn, c.fadeOut, 'equalPower', 'equalPower')
      }
    }
    return out
  })
}
