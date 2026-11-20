/**
 * NF-6 analysis cache and user corrections for "Detect tempo" and "Key & chords". Pure: no I/O, no clock.
 *
 * Detections live in the shared `AnalysisCaches` under analyser `key-chords-tempo` (key from `analysisCacheKey`, so a
 * new analyser version never reads an older result); protected media only in the `private` maps (`analysisStorage`).
 * A user correction never changes the detection: it is stored beside it and laid over it by `effectiveMusic`, so
 * "Reset to detected" is always possible and a re-analysis never loses the user's work.
 *
 * Persistence (`snapshotShared` / `loadShared`): only the shared maps are ever serialised; the caller writes the snapshot
 * as a profile app file (encrypted with the profile's data key while encryption is on). Private (protected) entries are
 * never part of a snapshot.
 */
import { analysisCacheKey, analysisStorage, validateAnalysisData, type AnalysisData, type AnalysisRef } from './analysis'
import type { AnalysisCaches } from './sampleSlices'
import { CHORD_QUALITIES, MUSIC_ANALYSER, type ChordQuality, type KeyMode, type MusicDetection } from './musicDetect'
import { isInt, isObj, isSample } from './check'
import { setDownbeatAt } from './beatSnap'

export type MusicKeyRef = Pick<AnalysisRef, 'contentHash' | 'protected' | 'sampleRate'>

/** A user correction. Every field is optional; an absent field keeps the detected value. */
export interface MusicCorrection {
  /** Tempo in bpm (MIN..MAX_CORRECTED_BPM). With or without `firstBeatSample`, the beat grid is rebuilt from it. */
  bpm?: number
  /** Sample position (at the analysis rate) of a beat the user marked; the grid is shifted to pass through it. */
  firstBeatSample?: number
  /** R14-beats: the user's hand-edited beat list (sorted samples); replaces the detected/gridded beats. */
  beats?: number[]
  /** R14-beats: a beat the user marked as a bar start; downbeats are every `beatsPerBar` beats from it. */
  downbeatSample?: number
  /** R14-beats: beats per bar (1..16) for the downbeat grouping. */
  beatsPerBar?: number
  /** The file's key; null = "no key". */
  key?: { tonic: number; mode: KeyMode } | null
  /** Chord labels the user set over a span; they replace the detected chords there. root/quality null = no chord. */
  chords?: { startSample: number; endSample: number; root: number | null; quality: ChordQuality | null }[]
}

export const MIN_CORRECTED_BPM = 20
export const MAX_CORRECTED_BPM = 400
export const MUSIC_STORE_CAPS = { chordEdits: 4096, beatEdits: 100_000, entries: 2000 } as const

export interface CorrectionMaps {
  shared: Map<string, MusicCorrection>
  private: Map<string, MusicCorrection>
}
export interface MusicStore {
  caches: AnalysisCaches
  corrections: CorrectionMaps
}
export const createMusicStore = (caches: AnalysisCaches = { shared: new Map(), private: new Map() }): MusicStore => ({
  caches,
  corrections: { shared: new Map(), private: new Map() }
})

export const musicKey = (r: Pick<AnalysisRef, 'contentHash'>): string => analysisCacheKey({ contentHash: r.contentHash, analyser: MUSIC_ANALYSER, hopSize: 1 })

function fail(m: string): never {
  throw new Error(m)
}
const isPc = (v: unknown): v is number => isInt(v) && (v as number) >= 0 && (v as number) <= 11
const QUALITIES = new Set<string>(CHORD_QUALITIES)

/** Throws with the reason when `raw` is not a valid correction. Lists are length-checked before iteration. */
export function validateCorrection(raw: unknown): MusicCorrection {
  if (!isObj(raw)) fail('correction is not an object')
  const c = raw as Record<string, unknown>
  if (c.bpm !== undefined && !(typeof c.bpm === 'number' && c.bpm >= MIN_CORRECTED_BPM && c.bpm <= MAX_CORRECTED_BPM)) fail(`tempo must be ${MIN_CORRECTED_BPM}..${MAX_CORRECTED_BPM} bpm`)
  if (c.firstBeatSample !== undefined && !isSample(c.firstBeatSample)) fail('beat position is invalid')
  if (c.beats !== undefined) {
    if (!Array.isArray(c.beats) || c.beats.length > MUSIC_STORE_CAPS.beatEdits) fail('beat list is not a list or has too many beats')
    let prev = -1
    for (const b of c.beats as unknown[]) {
      if (!isSample(b) || (b as number) <= prev) fail('beats must be strictly increasing sample positions')
      prev = b as number
    }
  }
  if (c.downbeatSample !== undefined && !isSample(c.downbeatSample)) fail('bar start position is invalid')
  if (c.beatsPerBar !== undefined && !(isInt(c.beatsPerBar) && c.beatsPerBar >= 1 && c.beatsPerBar <= 16)) fail('beats per bar must be 1..16')
  if (c.key !== undefined && c.key !== null) {
    const k = c.key
    if (!isObj(k) || !isPc(k.tonic) || (k.mode !== 'major' && k.mode !== 'minor')) fail('key is invalid')
  }
  if (c.chords !== undefined) {
    if (!Array.isArray(c.chords) || c.chords.length > MUSIC_STORE_CAPS.chordEdits) fail('chord edits is not a list or has too many entries')
    for (const e of c.chords as unknown[]) {
      if (!isObj(e) || !isSample(e.startSample) || !isSample(e.endSample) || (e.endSample as number) <= (e.startSample as number)) fail('chord edit span is invalid')
      const none = e.root === null && e.quality === null
      if (!none && !(isPc(e.root) && QUALITIES.has(e.quality as string))) fail('chord edit label is invalid')
    }
  }
  return raw as MusicCorrection
}

/** The detection as cache data (analyser `key-chords-tempo`, hop size 1: positions are plain samples). */
export function detectionToData(d: MusicDetection, lengthSamples: number): AnalysisData {
  const data: AnalysisData = {
    sampleRate: d.sampleRate,
    hopSize: 1,
    lengthSamples,
    tempoBpm: d.tempo ? d.tempo.bpm : null,
    tempoConfidence: d.tempo ? d.tempo.confidence : 0,
    beats: d.tempo ? d.tempo.beats : [],
    key: d.key,
    chords: d.chords.map((c) => ({ ...c }))
  }
  if (d.structure) {
    data.onsets = [...d.structure.onsets]
    data.downbeats = [...d.structure.downbeats]
    data.beatsPerBar = d.structure.beatsPerBar
    data.downbeatConfidence = d.structure.downbeatConfidence
  } else {
    // Marks a detection made by this analyser (it looked for onsets and found none), unlike an older one (M2).
    data.onsets = []
  }
  return validateAnalysisData(data)
}

/**
 * A detection stored before onsets / bar starts were detected (R14-beats). It is detected again on request (Analyse
 * stays available); the user's correction is kept, because it is stored under the same key (FIX-REVIEW-1.6.16 M2).
 */
export const analysisOutdated = (d: Pick<AnalysisData, 'onsets'>): boolean => d.onsets === undefined

/** Most beats per second a beat list may hold (16 = 960 bpm); hand-edited beats past the audio are dropped (M1). */
export const MAX_BEATS_PER_SECOND = 16

/** `beats` inside the audio and at most MAX_BEATS_PER_SECOND per second of it (keeps Fit to length and the overlay bounded). */
export function boundBeats(beats: readonly number[], lengthSamples: number, sampleRate: number): number[] {
  if (!(lengthSamples > 0) || !(sampleRate > 0)) return [...beats]
  const max = Math.ceil((lengthSamples / sampleRate) * MAX_BEATS_PER_SECOND) + 1
  const out = beats.filter((b) => b >= 0 && b < lengthSamples)
  return out.length > max ? out.slice(0, max) : out
}

/** Why the tempo cannot be changed now (M3): hand-edited beats replace the tempo grid, so a tempo change would do nothing. */
export const TEMPO_LOCKED_BY_BEATS = 'Beats were edited by hand, so they set the tempo. Reset to detected (or undo the beat edits) to change the tempo.'

/** The correction that sets the tempo to `bpm`, or the reason it is refused (hand-edited beats). */
export function tempoCorrection(m: EffectiveMusic, bpm: number): { ok: true; correction: MusicCorrection } | { ok: false; reason: string } {
  if (m.corrected.beats) return { ok: false, reason: TEMPO_LOCKED_BY_BEATS }
  return { ok: true, correction: { ...correctionOf(m), bpm } }
}

/** Stores a detection in the location its media allows (protected: private only). */
export function storeDetection(store: MusicStore, ref: MusicKeyRef, d: MusicDetection, lengthSamples: number): AnalysisData {
  if (d.sampleRate !== ref.sampleRate) fail('detection sample rate does not match the item')
  const data = detectionToData(d, lengthSamples)
  store.caches[analysisStorage(ref)].set(musicKey(ref), data)
  return data
}

/** The stored detection, or null: none stored, another analyser version, another rate, or invalid data. */
export function storedDetection(store: MusicStore, ref: MusicKeyRef): AnalysisData | null {
  const raw = store.caches[analysisStorage(ref)].get(musicKey(ref))
  if (!raw) return null
  try {
    const d = validateAnalysisData(raw)
    return d.sampleRate === ref.sampleRate && d.lengthSamples !== undefined ? d : null
  } catch {
    return null
  }
}

/** Sets (or with null clears: "Reset to detected") the user's correction. Validated before it is stored. */
export function setCorrection(store: MusicStore, ref: MusicKeyRef, correction: MusicCorrection | null): void {
  const map = store.corrections[analysisStorage(ref)]
  if (correction === null || Object.keys(correction).length === 0) map.delete(musicKey(ref))
  else map.set(musicKey(ref), structuredClone(validateCorrection(correction)))
}

export const storedCorrection = (store: MusicStore, ref: MusicKeyRef): MusicCorrection | null =>
  store.corrections[analysisStorage(ref)].get(musicKey(ref)) ?? null

export interface EffectiveMusic {
  sampleRate: number
  lengthSamples: number
  bpm: number | null
  tempoConfidence: number
  beats: number[]
  /** R14-beats: onsets, bar starts (subset of `beats`) and the beats per bar they use. */
  onsets: number[]
  downbeats: number[]
  beatsPerBar: number
  downbeatConfidence: number
  key: { tonic: number; mode: KeyMode; confidence: number } | null
  chords: { startSample: number; endSample: number; root: number | null; quality: ChordQuality | null; confidence: number; corrected: boolean }[]
  corrected: { tempo: boolean; key: boolean; chords: boolean; beats: boolean; downbeats: boolean }
  /** Set when the stored detection predates onsets / bar starts: Analyse detects it again (M2). */
  outdated?: boolean
}

/** Beat grid at `bpm` through `anchor`, from the first beat at or after 0 to the end. */
export function beatGrid(bpm: number, anchor: number, sampleRate: number, lengthSamples: number): number[] {
  const period = (60 * sampleRate) / bpm
  if (!(period >= 1) || lengthSamples <= 0) return []
  let first = anchor - Math.floor(anchor / period) * period
  if (first < 0) first += period
  const out: number[] = []
  for (let k = 0; ; k++) {
    const s = Math.round(first + k * period)
    if (s >= lengthSamples || out.length >= 100_000) break
    if (out.length === 0 || s > out[out.length - 1]) out.push(s)
  }
  return out
}

/** The detection with the user's correction laid over it. Corrected values carry confidence 1. */
export function effectiveMusic(data: AnalysisData, correction: MusicCorrection | null): EffectiveMusic {
  const c = correction ?? {}
  const length = data.lengthSamples ?? 0
  const tempoCorrected = c.bpm !== undefined || c.firstBeatSample !== undefined
  let bpm = data.tempoBpm ?? null
  let beats = [...(data.beats ?? [])]
  if (tempoCorrected) {
    bpm = c.bpm ?? bpm
    if (bpm !== null) beats = beatGrid(bpm, c.firstBeatSample ?? beats[0] ?? 0, data.sampleRate, length)
  }
  const beatsCorrected = c.beats !== undefined
  if (c.beats !== undefined) beats = boundBeats(c.beats, length, data.sampleRate)
  const beatsPerBar = c.beatsPerBar ?? data.beatsPerBar ?? 4
  // Bar starts: the user's marked beat wins; else the detected ones while the beat list is untouched; else every bar from the first beat.
  const downbeatsCorrected = c.downbeatSample !== undefined || c.beatsPerBar !== undefined
  let downbeats: number[]
  if (c.downbeatSample !== undefined && beats.includes(c.downbeatSample)) downbeats = setDownbeatAt(beats, beats.indexOf(c.downbeatSample), beatsPerBar)
  else if (!downbeatsCorrected && !beatsCorrected && !tempoCorrected && data.downbeats) downbeats = [...data.downbeats]
  else downbeats = setDownbeatAt(beats, 0, beatsPerBar)
  const keyCorrected = c.key !== undefined
  const key = keyCorrected ? (c.key ? { ...c.key, confidence: 1 } : null) : (data.key ?? null)

  type Seg = EffectiveMusic['chords'][number]
  let chords: Seg[] = (data.chords ?? []).map((s) => ({ ...s, corrected: false }))
  for (const e of c.chords ?? []) {
    const next: Seg[] = []
    for (const s of chords) {
      if (s.endSample <= e.startSample || s.startSample >= e.endSample) { next.push(s); continue }
      if (s.startSample < e.startSample) next.push({ ...s, endSample: e.startSample })
      if (s.endSample > e.endSample) next.push({ ...s, startSample: e.endSample })
    }
    next.push({ startSample: e.startSample, endSample: e.endSample, root: e.root, quality: e.quality, confidence: e.root === null ? 0 : 1, corrected: true })
    chords = next.sort((a, b) => a.startSample - b.startSample)
  }
  return {
    sampleRate: data.sampleRate,
    lengthSamples: length,
    bpm,
    tempoConfidence: tempoCorrected ? 1 : (data.tempoConfidence ?? 0),
    beats,
    onsets: [...(data.onsets ?? [])],
    downbeats,
    beatsPerBar,
    downbeatConfidence: downbeatsCorrected || beatsCorrected || tempoCorrected ? 1 : (data.downbeatConfidence ?? 0),
    key,
    chords,
    corrected: { tempo: tempoCorrected, key: keyCorrected, chords: (c.chords?.length ?? 0) > 0, beats: beatsCorrected, downbeats: downbeatsCorrected },
    ...(analysisOutdated(data) ? { outdated: true } : {})
  }
}

/** Below this confidence (0..1) a detected value is shown as "uncertain" (spec: noise scores 0.08 tempo / 0.20 key). */
export const UNCERTAIN_CONFIDENCE = 0.5

/**
 * The user's current correction, rebuilt from the effective result, so the UI can change one part (tempo, key or one
 * chord) and send the whole correction back without losing the others. Applying it again gives the same result.
 */
export function correctionOf(m: EffectiveMusic): MusicCorrection {
  const c: MusicCorrection = {}
  if (m.corrected.tempo && m.bpm !== null) {
    c.bpm = m.bpm
    if (m.beats.length > 0) c.firstBeatSample = m.beats[0]
  }
  if (m.corrected.beats) c.beats = [...m.beats]
  if (m.corrected.downbeats) {
    c.beatsPerBar = m.beatsPerBar
    if (m.downbeats.length > 0) c.downbeatSample = m.downbeats[0]
  }
  if (m.corrected.key) c.key = m.key ? { tonic: m.key.tonic, mode: m.key.mode } : null
  const edits = m.chords.filter((s) => s.corrected).map((s) => ({ startSample: s.startSample, endSample: s.endSample, root: s.root, quality: s.quality }))
  if (edits.length > 0) c.chords = edits
  return c
}

/** `m`'s correction with the chord over segment `index` set to root/quality (both null = "no chord"). */
export function withChord(m: EffectiveMusic, index: number, root: number | null, quality: ChordQuality | null): MusicCorrection {
  const seg = m.chords[index]
  if (!seg) fail('no chord segment there')
  const c = correctionOf(m)
  const edits = (c.chords ?? []).filter((e) => e.endSample <= seg.startSample || e.startSample >= seg.endSample)
  edits.push({ startSample: seg.startSample, endSample: seg.endSample, root, quality })
  return { ...c, chords: edits.sort((a, b) => a.startSample - b.startSample) }
}

// ---- persistence of the shared maps -------------------------------------------------------------------------------

export interface MusicSnapshot {
  version: 1
  analyses: [string, AnalysisData][]
  corrections: [string, MusicCorrection][]
}

const MUSIC_KEY_RE = new RegExp(`^[0-9a-z:|._-]{1,200}-${MUSIC_ANALYSER.id}-v${MUSIC_ANALYSER.version}-h1$`, 'i')

/** The shared maps' NF-6 entries (newest last, at most `entries` each). Private entries are never included. */
export function snapshotShared(store: MusicStore): MusicSnapshot {
  const analyses = [...store.caches.shared].filter(([k]) => MUSIC_KEY_RE.test(k)).slice(-MUSIC_STORE_CAPS.entries)
  const corrections = [...store.corrections.shared].slice(-MUSIC_STORE_CAPS.entries)
  return { version: 1, analyses, corrections }
}

/** Loads a snapshot into the shared maps; invalid or foreign entries are dropped. Returns how many entries were kept. */
export function loadShared(store: MusicStore, raw: unknown): number {
  if (!isObj(raw) || raw.version !== 1 || !Array.isArray(raw.analyses) || !Array.isArray(raw.corrections)) return 0
  let kept = 0
  const pairs = (v: unknown[]): [string, unknown][] =>
    v.slice(-MUSIC_STORE_CAPS.entries).filter((e): e is [string, unknown] => Array.isArray(e) && e.length === 2 && typeof e[0] === 'string' && MUSIC_KEY_RE.test(e[0]))
  for (const [k, d] of pairs(raw.analyses as unknown[])) {
    try {
      const data = validateAnalysisData(d)
      if (data.lengthSamples === undefined) continue
      store.caches.shared.set(k, data)
      kept++
    } catch { /* dropped */ }
  }
  for (const [k, c] of pairs(raw.corrections as unknown[])) {
    try {
      store.corrections.shared.set(k, validateCorrection(c))
      kept++
    } catch { /* dropped */ }
  }
  return kept
}

// ---- protected items: one sealed record per item -----------------------------------------------------------------

/**
 * A protected item's detection and correction, which the caller seals with the item's area key (never in a snapshot,
 * never the shared cache, never the profile app file). `key` is the item's `musicKey`: a record of older content is ignored.
 */
export interface PrivateMusicRecord {
  version: 1
  key: string
  detection: AnalysisData
  correction: MusicCorrection | null
}

/** The record to seal for a protected item, or null (not protected, or nothing detected yet). */
export function privateRecord(store: MusicStore, ref: MusicKeyRef): PrivateMusicRecord | null {
  if (!ref.protected) return null
  const detection = storedDetection(store, ref)
  return detection ? { version: 1, key: musicKey(ref), detection, correction: storedCorrection(store, ref) } : null
}

/** Loads an unsealed record into the private maps. False (nothing loaded) when it is invalid, foreign or of older content. */
export function loadPrivateRecord(store: MusicStore, ref: MusicKeyRef, raw: unknown): boolean {
  if (!ref.protected || !isObj(raw) || raw.version !== 1 || raw.key !== musicKey(ref)) return false
  try {
    const d = validateAnalysisData(raw.detection)
    if (d.sampleRate !== ref.sampleRate || d.lengthSamples === undefined) return false
    const c = raw.correction === null || raw.correction === undefined ? null : validateCorrection(raw.correction)
    store.caches.private.set(musicKey(ref), d)
    setCorrection(store, ref, c)
    return true
  } catch {
    return false
  }
}

/** Clears protected entries (on lock). */
export function clearPrivate(store: MusicStore): void {
  for (const [k] of store.caches.private) if (MUSIC_KEY_RE.test(k)) store.caches.private.delete(k)
  store.corrections.private.clear()
}
