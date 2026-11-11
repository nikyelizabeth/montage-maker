/**
 * Home project-card preview contracts (UX-home-project-card-previews).
 * Pure types + selection helpers. Side-cache I/O lives in main/projectPreviews.ts;
 * never stored inside the project file.
 */
import type { WorkspaceMode } from './workspaceMode'

/** Hover-to-play delay on Home cards (Preferences → Home; default on). */
export const HOME_HOVER_DELAY_MS = 700

/** ~15 s music / music-video preview window. */
export const HOME_PREVIEW_AUDIO_SEC = 15

/** Music Video proxy max length (seconds). */
export const HOME_PREVIEW_PROXY_SEC = 20

/** Cap for cached stills (longest side, px). */
export const HOME_PREVIEW_STILL_SIDE = 640

/** Cap for music-video proxy longest side. */
export const HOME_PREVIEW_PROXY_SIDE = 480

/** Luma mean below this (0..1) → near-black; reject as a Home still. */
export const STILL_LUMA_MEAN_MIN = 0.06
/** Luma mean above this (0..1) → near-white; reject. */
export const STILL_LUMA_MEAN_MAX = 0.94
/** Luma stddev below this → very low contrast / solid; reject. */
export const STILL_LUMA_STD_MIN = 0.03

export type HomePreviewKind = 'music' | 'video' | 'combined'

/** What the Home card may show / play (renderer-facing; URLs may be media: or data:). */
export interface HomePreview {
  /** Studio kind used to choose the preview strategy. */
  kind: HomePreviewKind
  /** Still image URL, or null → existing blank/placeholder tile. */
  stillUrl: string | null
  /** Audio or A/V URL for hover play (music / music video only). */
  playUrl: string | null
  /** True when the project is password-locked: no still, no play (plain black card). */
  locked: boolean
  /** Clip id chosen for a video still (stable random); absent for other kinds. */
  videoClipId?: string | null
}

export interface VideoClipRef {
  id: string
  path: string
}

/** Maps Home recent-meta / workspace mode onto a preview strategy. */
export function previewKindFor(mode: WorkspaceMode | undefined): HomePreviewKind {
  if (mode === 'music') return 'music'
  if (mode === 'combined') return 'combined'
  return 'video'
}

/**
 * Stable "random" clip for a video project: keep `previousId` while that clip still exists;
 * otherwise hash the project path into the current id list. Re-picked only when the chosen clip is gone.
 */
export function pickStableVideoClip(projectPath: string, clips: readonly VideoClipRef[], previousId?: string | null): VideoClipRef | null {
  if (!clips.length) return null
  if (previousId) {
    const keep = clips.find((c) => c.id === previousId)
    if (keep) return keep
  }
  let h = 2166136261 >>> 0
  const key = projectPath.replace(/\\/g, '/').toLowerCase()
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  return clips[h % clips.length] ?? null
}

/** Video media items usable as a Home still (video or gif with a path). */
export function videoClipsFromMedia(media: readonly { id?: unknown; path?: unknown; kind?: unknown }[] | undefined): VideoClipRef[] {
  if (!media?.length) return []
  const out: VideoClipRef[] = []
  for (const m of media) {
    if (typeof m?.id !== 'string' || !m.id) continue
    if (typeof m?.path !== 'string' || !m.path) continue
    if (m.kind !== 'video' && m.kind !== 'gif') continue
    out.push({ id: m.id, path: m.path })
  }
  return out
}

/** Hover autoplay is allowed only when the Home pref is on and nothing blocks playback. */
export function homeHoverAllowed(opts: {
  pref: 'on' | 'off' | undefined
  locked: boolean
  kind: HomePreviewKind
  recording: boolean
  quiet: boolean
  reducedMotion: boolean
}): boolean {
  if (opts.pref === 'off') return false
  if (opts.locked) return false
  if (opts.kind === 'video') return false
  if (opts.recording || opts.quiet) return false
  if (opts.reducedMotion) return false
  return true
}

/** Blank / locked card: no still, no play. */
export function lockedHomePreview(kind: HomePreviewKind): HomePreview {
  return { kind, stillUrl: null, playUrl: null, locked: true }
}

/** Luma mean / stddev of an 8-bit greyscale (or RGB averaged) buffer, normalised 0..1. */
export function lumaStats(samples: ArrayLike<number>, channels = 1): { mean: number; stddev: number } {
  const n = Math.floor(samples.length / Math.max(1, channels))
  if (n <= 0) return { mean: 0, stddev: 0 }
  let sum = 0
  let sumSq = 0
  for (let i = 0; i < n; i++) {
    let y: number
    if (channels >= 3) {
      const o = i * channels
      y = (Number(samples[o]!) * 0.2126 + Number(samples[o + 1]!) * 0.7152 + Number(samples[o + 2]!) * 0.0722) / 255
    } else {
      y = Number(samples[i]!) / 255
    }
    sum += y
    sumSq += y * y
  }
  const mean = sum / n
  const variance = Math.max(0, sumSq / n - mean * mean)
  return { mean, stddev: Math.sqrt(variance) }
}

/** True when mean/stddev pass the owner near-black / near-white / low-contrast gate. */
export function isAcceptableStillLuma(mean: number, stddev: number): boolean {
  if (!(mean >= STILL_LUMA_MEAN_MIN && mean <= STILL_LUMA_MEAN_MAX)) return false
  if (stddev < STILL_LUMA_STD_MIN) return false
  return true
}

/**
 * Candidate timeline times (seconds) for a Home still: middle first, then ±5 %, ±10 %, …
 * clamped to [25 %, 75 %] of duration. Empty when duration is non-positive.
 */
export function stillTimeCandidates(durationSec: number): number[] {
  if (!(durationSec > 0) || !Number.isFinite(durationSec)) return []
  const lo = durationSec * 0.25
  const hi = durationSec * 0.75
  const mid = durationSec * 0.5
  const out: number[] = []
  const push = (t: number): void => {
    const c = Math.min(hi, Math.max(lo, t))
    if (!out.some((x) => Math.abs(x - c) < 1e-6)) out.push(c)
  }
  push(mid)
  for (let step = 0.05; step <= 0.25 + 1e-9; step += 0.05) {
    push(mid - durationSec * step)
    push(mid + durationSec * step)
  }
  return out
}

export interface TimelineStillHit {
  /** Media / clip source id (null = black filler / title card — skip). */
  sourceId: string | null
  /** Seconds into the source file. */
  sourceTime: number
  /** Timeline time used. */
  timelineTime: number
  /** True when this scene is an inserted title/intro card. */
  titleCard: boolean
}

type StillScene = {
  start: number
  duration: number
  card?: unknown
  panels?: { clips?: { sourceId: string | null; start: number; duration: number; in?: number }[] }[]
}

/**
 * Resolves which source frame is showing at `timelineTime` (first panel, first covering clip).
 * Title-only / solid filler (no sourceId) are marked so callers can skip them.
 */
export function timelineStillAt(
  arrangement: { duration: number; scenes?: StillScene[] } | null | undefined,
  timelineTime: number
): TimelineStillHit | null {
  if (!arrangement || !(arrangement.duration > 0)) return null
  const scenes = arrangement.scenes ?? []
  const t = Math.min(Math.max(0, timelineTime), Math.max(0, arrangement.duration - 1e-3))
  const scene = scenes.find((s) => t >= s.start && t < s.start + s.duration) ?? scenes[scenes.length - 1]
  if (!scene) return null
  const local = Math.max(0, t - scene.start)
  const titleCard = !!scene.card
  const panel = scene.panels?.[0]
  const clip = panel?.clips?.find((c) => local >= c.start && local < c.start + c.duration) ?? panel?.clips?.[0]
  if (!clip || clip.sourceId == null) {
    return { sourceId: null, sourceTime: 0, timelineTime: t, titleCard }
  }
  const intoClip = Math.max(0, local - clip.start)
  return {
    sourceId: clip.sourceId,
    sourceTime: Math.max(0, (clip.in ?? 0) + intoClip),
    timelineTime: t,
    titleCard
  }
}

/**
 * Walks stillTimeCandidates; skips title cards and null sources; returns the first hit.
 * When `previous` is still a valid non-title hit near the same source, keep it (stable across reloads).
 */
export function pickTimelineStill(
  arrangement: { duration: number; scenes?: StillScene[] } | null | undefined,
  previous?: { timelineTime?: number | null; sourceId?: string | null } | null
): TimelineStillHit | null {
  if (!arrangement || !(arrangement.duration > 0)) return null
  if (previous?.timelineTime != null && previous.sourceId) {
    const keep = timelineStillAt(arrangement, previous.timelineTime)
    if (keep && keep.sourceId === previous.sourceId && !keep.titleCard) return keep
  }
  for (const t of stillTimeCandidates(arrangement.duration)) {
    const hit = timelineStillAt(arrangement, t)
    if (!hit || hit.titleCard || !hit.sourceId) continue
    return hit
  }
  // Last resort: any non-title clip anywhere.
  for (const s of arrangement.scenes ?? []) {
    if (s.card) continue
    for (const p of s.panels ?? []) {
      for (const c of p.clips ?? []) {
        if (c.sourceId) {
          return {
            sourceId: c.sourceId,
            sourceTime: Math.max(0, c.in ?? 0),
            timelineTime: s.start + c.start,
            titleCard: false
          }
        }
      }
    }
  }
  return null
}

/**
 * Prefer a marker whose name looks like a chorus (case-insensitive); else null.
 * `sampleRate` converts marker.sample → seconds.
 */
export function chorusMarkerOffsetSec(
  markers: readonly { sample?: unknown; name?: unknown }[] | undefined,
  sampleRate: number
): number | null {
  if (!markers?.length || !(sampleRate > 0)) return null
  const hit = markers.find((m) => typeof m.name === 'string' && /chorus/i.test(m.name))
  if (!hit || typeof hit.sample !== 'number' || !(hit.sample >= 0)) return null
  return hit.sample / sampleRate
}

/**
 * Given per-window RMS values over a mix (equal hop), return the start time (seconds) of the
 * loudest window that still leaves `windowSec` of audio after it. Falls back to 0.
 */
export function loudestWindowStartSec(rms: readonly number[], hopSec: number, windowSec: number, durationSec: number): number {
  if (!rms.length || !(hopSec > 0) || !(durationSec > 0)) return 0
  const maxStart = Math.max(0, durationSec - windowSec)
  let bestI = 0
  let best = -1
  for (let i = 0; i < rms.length; i++) {
    const t = i * hopSec
    if (t > maxStart + 1e-9) break
    const v = rms[i] ?? -1
    if (v > best) {
      best = v
      bestI = i
    }
  }
  return Math.min(maxStart, bestI * hopSec)
}
