import type { AudioTrack, FilterName, Flip, Layout, MediaItem, PanelConfig, RenderSettings, Transition } from '../types'

/**
 * Where a scene's panels sit. Stored as a reference rather than pixels so changing the output
 * resolution doesn't rebuild the arrangement. `auto-grid` is the original layout picker: its grid
 * turns sideways for portrait output.
 */
export type LayoutRef =
  | { kind: 'auto-grid'; count: Layout }
  | { kind: 'grid'; cols: number; rows: number }
  | { kind: 'custom'; rects: Rect[]; design?: Design; template?: string }

/** Normalized rectangle: 0..1 of the output frame. */
export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

/**
 * A layout as the designer edits it: column widths and row heights (fractions summing to 1) and
 * panels covering whole cells. Panels never overlap; the order of `cells` is the panel order.
 */
export interface Design {
  cols: number[]
  rows: number[]
  cells: { c: number; r: number; cs: number; rs: number }[]
}

export interface ClipInstance {
  /** Stable id; generated clips use `<panel>.<n>`. */
  id: string
  /** Library item id, or null for a black filler. */
  sourceId: string | null
  /** Seconds from the start of the panel's lane. */
  start: number
  duration: number
  /** Trailing seconds of `duration` spent frozen on the last frame. */
  hold: number
  filter: FilterName
  /** Seconds into the source where playback starts (a continued, split or trimmed clip). */
  in?: number
  /** Mirrors this clip inside its panel (on top of the panel's own flip). */
  flip?: Flip
  /** Part of the source picture to use, 0..1 of its width and height. */
  crop?: Rect
  /** How this clip takes over from the previous one in its panel; unset uses the default. */
  transition?: Transition
  /** Sound level of this clip in dB (videos). */
  gain?: number
}

/**
 * One piece of music on the music track. Pieces play one after another; `crossfade` seconds of
 * each overlap the end of the previous one.
 */
export interface MusicClip {
  id: string
  /** AudioTrack id. */
  sourceId: string
  /** Seconds into the track. */
  in: number
  duration: number
  gain?: number
  fadeIn?: number
  fadeOut?: number
  crossfade?: number
}

export interface ScenePanel {
  id: string
  /** Panel number in the recipe (assignments and per-panel settings use it). */
  index: number
  /** Set when this panel shows another panel's lane. */
  mirrorOf: number | null
  flip: Flip
  /** Seconds trimmed from the start of the lane, so the panel runs ahead. */
  offset: number
  /** Length the clips cover; zero for mirrors. */
  length: number
  clips: ClipInstance[]
  itemCount: number
  passLength: number
}

export interface Scene {
  id: string
  start: number
  duration: number
  layout: LayoutRef
  panels: ScenePanel[]
  /** How this scene takes over from the previous one; unset uses the default. */
  transition?: Transition
}

/** The resolved montage: what plays where and when. Saved so reopening never reshuffles. */
export interface Arrangement {
  scenes: Scene[]
  duration: number
  mediaDuration: number
  audioDuration: number
  unusedCount: number
  /** Hash of the recipe this was generated from; a mismatch means the recipe changed since. */
  generatedFrom: string
  /** Edited by hand: recipe changes no longer regenerate it automatically. */
  edited: boolean
  /**
   * The music track once it has been edited (trimmed, split, faded). Unset: the tracks play back
   * to back as listed, looping if asked. Kept when the arrangement is regenerated.
   */
  music?: MusicClip[]
}

/** The inputs generation reads. */
export interface Recipe {
  media: MediaItem[]
  audio: AudioTrack[]
  render: RenderSettings
  panels: PanelConfig[]
  seed: number
}

/**
 * Settings that only change how the arrangement is encoded, never what it contains. Changing
 * these must not regenerate it.
 */
export const OUTPUT_KEYS = [
  'resolution',
  'fps',
  'fitMode',
  'letterbox',
  'background',
  'gutter',
  'quality',
  'batchCount',
  'shuffleEachRender',
  'loopAudio',
  'audioFadeOut',
  'transitions',
  'audioMix'
] as const satisfies readonly (keyof RenderSettings)[]

export type OutputKey = (typeof OUTPUT_KEYS)[number]

export function isOutputKey(key: keyof RenderSettings): key is OutputKey {
  return (OUTPUT_KEYS as readonly string[]).includes(key)
}
