/**
 * Synced sample preview (1.6.14): plan key- and tempo-synced loop audition via the E9 stretch engine.
 *
 * Control plane only — pure TypeScript, no I/O, never on the audio thread. Toggles are per preview
 * session (not project data). Stretch settings feed the existing clip-stretch / derive path so
 * audition uses the same ratio + semitones math as Apply stretch (offline parity when the user
 * later drops the loop and stretches a clip).
 *
 * Patent-safe form: phase-vocoder / WSOLA time-stretch (own E9 / MIT Signalsmith path) + simple
 * pitch-class transpose. Neutral name "Synced sample preview" only. Checklist C (stretch) + E
 * (tempo/key as user/project values, not proprietary analysis).
 */
import { MIN_RATIO, MAX_RATIO, MAX_SEMITONES } from './stretchDsp'
import { NEUTRAL_STRETCH, isNeutral, type StretchSettings } from './clipStretchCore'
import { parseKeySigText, PITCH_CLASS_NAMES } from './scales'
import type { TempoEvent } from './timebase'

/** Labs gate id (LABS_FLAGS row; default off). */
export const SAMPLE_PREVIEW_LABS_ID = 'labs.syncedSamplePreview' as const

/** Per-preview toggles (session UI state). */
export interface SamplePreviewToggles {
  /** Stretch preview length to project tempo when the loop BPM is known. */
  syncTempo: boolean
  /** Transpose preview to project key when both loop and project keys are known. */
  syncKey: boolean
}

export const DEFAULT_SAMPLE_PREVIEW_TOGGLES: SamplePreviewToggles = {
  syncTempo: false,
  syncKey: false
}

/** Loop / sample metadata used to plan a synced audition. */
export interface SamplePreviewSourceMeta {
  /** Loop BPM when known (catalogue / pack tag). */
  bpm?: number
  /** Pitch-class root 0..11 when known. */
  keyRoot?: number
}

/** Project context for sync (tempo at tick 0 + optional keySig text). */
export interface SamplePreviewProjectContext {
  /** Project tempo at the arrangement start (BPM). */
  bpm: number
  /** Pitch-class root from MusicSection.keySig when parseable; else null. */
  keyRoot: number | null
}

export type SamplePreviewPlan =
  | { ok: true; settings: StretchSettings; ratio: number; semitones: number; needsStretch: boolean; summary: string }
  | { ok: false; reason: string }

const isFinitePos = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0

/** Sanitize toggles from UI / localStorage. Never throws. */
export function sanitizeSamplePreviewToggles(raw: unknown): SamplePreviewToggles {
  if (typeof raw !== 'object' || raw === null) return { ...DEFAULT_SAMPLE_PREVIEW_TOGGLES }
  const o = raw as Record<string, unknown>
  return {
    syncTempo: o.syncTempo === true,
    syncKey: o.syncKey === true
  }
}

/** Project BPM at tick 0 from a tempo map (fallback 120). */
export function projectBpmAtZero(tempoMap: readonly TempoEvent[] | null | undefined): number {
  if (!Array.isArray(tempoMap) || tempoMap.length < 1) return 120
  const first = tempoMap.find((e) => e.tick === 0) ?? tempoMap[0]
  const bpm = first?.bpm
  return isFinitePos(bpm) ? bpm : 120
}

/** Project key root from keySig text, or null when unknown. */
export function projectKeyRoot(keySig: string | null | undefined): number | null {
  const k = parseKeySigText(keySig)
  return k ? k.root : null
}

/**
 * Time-stretch ratio so a loop at `sourceBpm` plays at `projectBpm`.
 * E9 ratio is output length / base length, so ratio = source / project
 * (a 100 BPM loop in a 150 BPM project plays at 0.667× length). Clamped to E9 limits.
 * Missing / invalid BPM → 1.
 */
export function ratioFromBpms(sourceBpm: number | undefined, projectBpm: number): number {
  if (!isFinitePos(sourceBpm) || !isFinitePos(projectBpm)) return 1
  const r = sourceBpm / projectBpm
  return Math.min(MAX_RATIO, Math.max(MIN_RATIO, r))
}

/**
 * Shortest signed semitone distance from source pitch class to project pitch class (−6..+6).
 * Unknown roots → 0.
 */
export function semitonesFromPitchClasses(sourceRoot: number | undefined, projectRoot: number | null): number {
  if (sourceRoot === undefined || projectRoot === null) return 0
  if (!Number.isSafeInteger(sourceRoot) || sourceRoot < 0 || sourceRoot > 11) return 0
  if (!Number.isSafeInteger(projectRoot) || projectRoot < 0 || projectRoot > 11) return 0
  let d = projectRoot - sourceRoot
  if (d > 6) d -= 12
  if (d < -6) d += 12
  return Math.min(MAX_SEMITONES, Math.max(-MAX_SEMITONES, d))
}

/** Parse a free-text loop key ("C", "Am", "F#") to pitch class, or null. */
export function parseLoopKeyRoot(text: string | null | undefined): number | null {
  const k = parseKeySigText(text)
  return k ? k.root : null
}

/**
 * Build E9 stretch settings for a synced sample preview.
 * Tempo and/or key sync are applied only when the matching toggle is on and inputs are known.
 */
export function planSyncedSamplePreview(
  toggles: SamplePreviewToggles,
  source: SamplePreviewSourceMeta,
  project: SamplePreviewProjectContext
): SamplePreviewPlan {
  const t = sanitizeSamplePreviewToggles(toggles)
  if (!isFinitePos(project.bpm)) return { ok: false, reason: 'Project tempo must be a positive BPM.' }

  let ratio = 1
  let semitones = 0
  const parts: string[] = []

  if (t.syncTempo) {
    if (!isFinitePos(source.bpm)) {
      return { ok: false, reason: 'Sync tempo needs a loop BPM. Pick a loop that lists its tempo, or turn Sync tempo off.' }
    }
    ratio = ratioFromBpms(source.bpm, project.bpm)
    parts.push(`${Math.round(source.bpm)} → ${Math.round(project.bpm)} BPM (${ratio.toFixed(3)}×)`)
  }

  if (t.syncKey) {
    if (source.keyRoot === undefined || project.keyRoot === null) {
      return {
        ok: false,
        reason: 'Sync key needs a loop key and a project key. Set the project key signature, or turn Sync key off.'
      }
    }
    if (!Number.isSafeInteger(source.keyRoot) || source.keyRoot < 0 || source.keyRoot > 11) {
      return { ok: false, reason: 'Loop key must be a pitch class 0..11.' }
    }
    semitones = semitonesFromPitchClasses(source.keyRoot, project.keyRoot)
    const from = PITCH_CLASS_NAMES[source.keyRoot] ?? '?'
    const to = PITCH_CLASS_NAMES[project.keyRoot] ?? '?'
    parts.push(`${from} → ${to} (${semitones >= 0 ? '+' : ''}${semitones} st)`)
  }

  const settings: StretchSettings = {
    ratio,
    semitones,
    quality: 'normal'
  }
  const needsStretch = !isNeutral(settings)
  const summary = parts.length ? parts.join('; ') : 'Preview at original tempo and pitch'
  return { ok: true, settings, ratio, semitones, needsStretch, summary }
}

/** True when toggles request a non-neutral stretch and planning succeeds. */
export function samplePreviewNeedsStretch(
  toggles: SamplePreviewToggles,
  source: SamplePreviewSourceMeta,
  project: SamplePreviewProjectContext
): boolean {
  const p = planSyncedSamplePreview(toggles, source, project)
  return p.ok && p.needsStretch
}

/** Neutral settings helper for callers that disable sync. */
export function neutralPreviewSettings(): StretchSettings {
  return { ...NEUTRAL_STRETCH }
}
