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

/** Cap for cached stills (longest side, px). */
export const HOME_PREVIEW_STILL_SIDE = 640

/** Cap for music-video proxy longest side. */
export const HOME_PREVIEW_PROXY_SIDE = 480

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
