import type { AudioTrack, Eq, FilterName, Flip, Layout, MediaItem, PanelConfig, RenderSettings, Transition } from '../types'
import type { EffectScopes, EffectState, FilterStep } from './effects'
import type { BgItem, BgLayer } from './background'
import type { DynamicLook } from './filters'
import type { KeyframeMap } from './keyframes'
import type { Marker } from './markers'
import type { SfxLink } from '../music/sfxSpotting'
import type { LyricEvent } from './lyrics'
import type { PanelMotionDefaults } from './panelMotion'

/**
 * Where a scene's panels sit. Stored as a reference rather than pixels so changing the output
 * resolution doesn't rebuild the arrangement. `auto-grid` is the original layout picker: its grid
 * turns sideways for portrait output.
 */
export type LayoutRef =
  | { kind: 'auto-grid'; count: Layout }
  | { kind: 'grid'; cols: number; rows: number }
  | { kind: 'custom'; rects: Rect[]; design?: Design; template?: string; base?: LayoutRef }
// `base`: set on a scene's layout edited in the preview (spec §22): the layout it started as, for Reset.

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
  /** Library item id, or null for a black filler (or a built-in generator — see `generator`). */
  sourceId: string | null
  /**
   * Built-in generator (CE-generators): picture/tone with no media file. Only meaningful when
   * `sourceId` is null and the clip is not `disabled`. Older builds ignore it (black filler).
   * This build stamps `requires: core-edit-generators` when present (see `generators.ts`).
   */
  generator?: import('./generators').ClipGenerator
  /** Seconds from the start of the panel's lane (resolved display / absolute default). */
  start: number
  /**
   * Id of another sequence this clip plays (a nested/compound clip, 4848). Reserved: a sequence that is
   * referenced here cannot be removed.
   */
  sequenceRef?: string
  /**
   * Id of a multicam group (`Arrangement.multicam`) this clip plays (MC-switch-export): the clip's window
   * [in, in + duration) of group time, expanded into ordinary per-angle clips by `expandMulticam` in the
   * shared flattening. Needs `requires: multicam` (stamped while the group exists). Older builds ignore it.
   */
  multicamRef?: string
  /**
   * DERIVED by `expandMulticam` only (never stored): the clip's SOUND comes from this source at `in` seconds
   * instead of from `sourceId` (multicam reference audio stays continuous across angle cuts). Read by
   * `audioEvents`; absent = the clip's own source.
   */
  audioFrom?: { sourceId: string; in: number }
  /**
   * FC3 / TIME-ANCHORING: how `start` is anchored. Absent = `absolute` (legacy projects).
   * `beat` follows tempo via `anchorTick`; `frame` / `sample` keep their indices; `absolute` ignores tempo.
   */
  timeAnchor?: 'beat' | 'frame' | 'sample' | 'absolute'
  /** Musical tick of clip start when `timeAnchor` is `beat`. */
  anchorTick?: number
  /** Frame index of clip start when `timeAnchor` is `frame`. */
  anchorFrame?: number
  /** Sample index of clip start when `timeAnchor` is `sample`. */
  anchorSample?: number
  duration: number
  /** Trailing seconds of `duration` spent frozen on the last frame. */
  hold: number
  /** Version 3 projects: the clip's filter. From version 4 always 'none'; filters come from `effects`. */
  filter: FilterName
  /** Seconds into the source where playback starts (a continued, split or trimmed clip). */
  in?: number
  /** Title of this use only (over the media's title and file name; see `displayTitle`). */
  title?: string
  /** Mirrors this clip inside its panel (on top of the panel's own flip). */
  flip?: Flip
  /** Part of the source picture to use, 0..1 of its width and height. */
  crop?: Rect
  /**
   * CM-6 per-shot focus for vertical / square reframe (0..1 of the picture after `crop`).
   * Absent keys use the panel focus, else centre. Older builds ignore it; this build stamps
   * `requires: aspect-reframe` when any override is stored (see `aspectReframe.ts`).
   */
  aspectFocus?: Partial<Record<'9:16' | '1:1', { x: number; y: number }>>
  /**
   * Resolved only (`effectiveArrangement`): how this clip takes over from the previous one.
   * Version 3 projects stored it here; it is now the clip's transition override in `effects`.
   */
  transition?: Transition
  /** Resolved only: the filters this clip gets, in order. */
  look?: FilterStep[]
  /** Resolved only: rapid-flashing filters that change while the clip plays (after `look`). */
  dynamic?: DynamicLook
  /** This clip's own effect settings (overrides of its panel, scene and project). */
  effects?: EffectScopes
  /** Resolved only: overlay presets repeated inside this clip's panel while it shows, bottom first. */
  overlays?: OverlayLook[]
  /**
   * Whole-frame overlays are cut away over this clip's panel while the clip shows (an explicit
   * rectangular mask; the overlay itself is composited once over the whole picture).
   * Distinct from vector shape masks (`masks`) — panel-exclusion only.
   */
  overlayMask?: boolean
  /**
   * Keyframed vector masks + garbage mattes (LAY-masks): rect / ellipse / polygon / Bezier with
   * feather, invert, opacity. Absent = none. Distinct from `overlayMask` panel exclusion.
   * See `maskOps.ts`. Stamps `requires: vector-masks` when set.
   */
  masks?: import('./maskOps').VectorMask[]
  /**
   * Optional classical luma key (LAY-luma-key): threshold / softness / invert.
   * Absent = off. Older builds ignore it; this build stamps `requires: luma-key` when set
   * (see `keyOps.ts`). Full colour key is deferred.
   */
  key?: import('./keyOps').KeySpec
  /** Sound level of this clip in dB (videos). */
  gain?: number
  /**
   * Per-clip loudness normalize metadata (CE-clip-normalize): measured LUFS of the trimmed source
   * and the target used to write `gain`. Absent when never normalized. Older builds ignore it;
   * `requires: core-edit-clip-loudness` when a gate is also set (see `clipLoudness.ts`).
   */
  loudness?: import('./clipLoudness').ClipLoudness
  /**
   * Optional noise gate on this clip's own sound (threshold / attack / release / hold). Offline
   * preview and export only; older builds ignore it.
   */
  gate?: import('./clipLoudness').ClipGate
  /** EQ of this clip's sound (before its panel's EQ). */
  eq?: Eq | null
  /** Keyframes (times from the clip's start; see `keyframes.ts`). Older builds ignore them. */
  kf?: KeyframeMap
  /** Playback speed 0.25..4 (unset: 1; see `speed.ts`). Older builds play at normal speed. */
  speed?: number
  /** SF-1 speed ramp keys (see `speed.ts` `Remap.ramp`). Older builds ignore it (project `requires` 'speed-ramp'). */
  ramp?: import('./speed').SpeedKey[]
  /**
   * High-fps conform (CE-slowmo-conform): speed came from project_fps/source_fps and may be below 0.25.
   * Older builds ignore the flag and clamp the stored speed on load.
   */
  conform?: boolean
  /** Plays the used stretch of the video backwards (silent). */
  reverse?: boolean
  /** A freeze frame: the single frame at `in`, shown for the clip's whole length (silent). */
  freeze?: boolean
  /** Boomerang: seconds of source in one forward-then-back leg (see `speed.ts` `Remap.boomerang`). Silent. Older builds play forward. */
  boomerang?: number
  /** The clip's own sound is left out. */
  muteAudio?: boolean
  /**
   * J cut (CE-jl-cuts): the clip's sound starts this many output seconds BEFORE its picture. Absent = 0.
   * Clamped to the source handle (`jl.ts`). Older builds ignore it (the project `requires` core-edit-jl).
   */
  audioIn?: number
  /** L cut: the clip's sound keeps playing this many output seconds AFTER its picture ends. Absent = 0. */
  audioOut?: number
  /**
   * Timeline mute for picture and sound: the clip keeps its place and length (no ripple) but is not
   * shown, heard or exported (black filler / silent). Absent or false = normal. Older builds ignore it.
   */
  disabled?: boolean
  /** Other shots / takes / cues stacked on this clip (see `alternates.ts`); the clip itself holds the active one. Older builds ignore them. */
  alts?: import('./alternates').ClipAlternate[]
  /** Optional game-audio metadata (see `../gameMetadata.ts`). Absent unless used; older builds ignore it. */
  game?: import('../gameMetadata').GameMetadata
}

/**
 * One piece of music on the music track. Pieces play one after another; `crossfade` seconds of
 * each overlap the end of the previous one.
 */
export interface MusicClip {
  id: string
  /** AudioTrack id. Empty when `spacer` (silence gap for sync lock). */
  sourceId: string
  /** Seconds into the track. */
  in: number
  duration: number
  /**
   * Silence spacer for sync lock (CE-sync-lock): advances the music timeline without reading a track.
   * Omit / false = a normal piece. Older builds ignore unknown fields; syncMusic keeps spacers.
   */
  spacer?: boolean
  /** Title of this piece only (over the track's title and file name). */
  title?: string
  gain?: number
  fadeIn?: number
  fadeOut?: number
  crossfade?: number
  /**
   * R14 Fit to length: curve of the crossfade INTO this piece. 'equalPower' = sin law (FFmpeg afade curve=qsin, the
   * Music Studio's equal-power fade). Absent = linear, as before; older builds ignore it and play the crossfade linear.
   */
  crossfadeShape?: 'equalPower'
  /** EQ of this piece (before its track's EQ). */
  eq?: Eq | null
  /** Keyframes (volume only; times from the piece's start). */
  kf?: KeyframeMap
  /** Cross-studio hand-off (see `shared/handoff.ts`): the Music Studio clip this piece is edited in. */
  link?: AudioLink
  /** Other takes / cues stacked on this piece (see `alternates.ts`); the piece itself holds the active one. Older builds ignore them. */
  alts?: import('./alternates').ClipAlternate[]
  /** Optional game-audio metadata (see `../gameMetadata.ts`). Absent unless used; older builds ignore it. */
  game?: import('../gameMetadata').GameMetadata
}

/** UX-cross-app-handoff: a soundtrack piece linked to a track in the project's music section. The original audio is always kept. */
export interface AudioLink {
  studio: 'music'
  trackId: string
  clipId: string
  /** `AudioTrack` id the piece used before any bounce (the original; never removed). */
  originalSourceId: string
  originalIn: number
  /** `AudioTrack` id of the bounce that currently replaces the original, once bounced. */
  bouncedSourceId?: string
  /** Signature of the music track when it was bounced (a later change makes the bounce stale). */
  bouncedSignature?: string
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
  /** Effect settings of this panel in this scene (panels of other scenes are separate unless linked). */
  effects?: EffectScopes
  /** Panels of different scenes sharing a link id are edited together. */
  link?: string
  /**
   * How much of this panel's picture shows in this scene, 0..1 (unset: 1, fully shown; 0: hidden, the
   * background shows through). Its texts, overlays and sound are not affected. Older builds ignore it.
   */
  opacity?: number
  /** Stacking position in this scene (higher is in front); unset: the panel's place in the list (see `panelLook.ts`). */
  z?: number
  /** Border, corner radius and shadow of this panel in this scene, px at output size (see `panelLook.ts`); unset: none. */
  border?: { w: number; color: string; a?: number }
  radius?: number
  shadow?: { dx: number; dy: number; blur: number; color: string; a?: number }
  /** What shows behind this panel's picture in this scene (G4, see `panelBackground.ts`): a colour or a file of `layerMedia`; unset: the montage background. */
  bg?: { color?: string; media?: string; a?: number }
  /** Keyframes (times from the start of the scene; see `keyframes.ts`). Older builds ignore them. */
  kf?: KeyframeMap
  /**
   * Vector masks + garbage mattes on the panel's assembled picture (LAY-masks). Absent = none.
   * Distinct from clip `overlayMask` panel-exclusion holes. See `maskOps.ts`.
   */
  masks?: import('./maskOps').VectorMask[]
  /**
   * Optional classical luma key on the panel's assembled picture (LAY-luma-key). Absent = off.
   * See `keyOps.ts`. Older builds ignore it.
   */
  key?: import('./keyOps').KeySpec
  /**
   * Lane lock (CE-sync-lock): when true, inserts/trims/moves/deletes that would mutate this lane are refused.
   * Absent / false = unlocked (legacy). Omit on save when false.
   */
  locked?: boolean
  /**
   * Sync lock (CE-sync-lock): when true, insert / ripple-delete / ripple-trim that move later clip starts
   * also shift every other sync-locked source panel (and music when `musicSyncLock`) by the same Δ.
   * Absent / false = off (legacy). Link groups stay look-only.
   */
  syncLock?: boolean
  /**
   * Persisted output hide (TL-track-state): panel picture omitted in Preview/export (timing kept).
   * Distinct from view-only hidden row prefs. Absent / false = shown. Omit on save when false.
   */
  hidden?: boolean
  /**
   * Named row colour (TL-track-state): `#rrggbb` display tint for the lane header. Absent = theme default.
   * Does not change the picture pixels. Older builds ignore it.
   */
  color?: string
}

export interface Scene {
  id: string
  start: number
  duration: number
  layout: LayoutRef
  panels: ScenePanel[]
  /** Resolved only: how this scene takes over from the previous one (version 3 stored it here). */
  transition?: Transition
  /** Resolved only: filters on the whole composed picture of this scene (before overlays and texts). */
  frameLook?: FilterStep[]
  /** Effect settings of this scene (overrides of the project's). */
  effects?: EffectScopes
  /**
   * Panel entrance/exit defaults for this scene (M2; see `panelMotion.ts`). Unset inherits the
   * project default. Older builds ignore it; recipes write `ScenePanel.kf` when applied.
   */
  panelMotion?: PanelMotionDefaults
  /**
   * A scene the user inserted (intro, outro, break; read it through `isInserted`). The persisted
   * marker keeps its old name so 1.2 keeps such scenes in place and shows their colour.
   */
  card?: TitleCard
  /**
   * A name given by the user (display only; inserted scenes only, because generated scene ids are
   * positional and not stable across regeneration). Older builds ignore it.
   */
  name?: string
  /** The length was set by hand (stretched): a single scene no longer follows its longest lane. */
  fixed?: boolean
  /** Resolved only (`effectiveArrangement`): the background items of this scene, in time order. */
  bg?: BgItem[]
  /** Resolved only: every layer of a stacked or see-through background (set only then; `bg` is the lowest drawn layer). */
  bgLayers?: BgLayer[]
}

export interface TitleCard {
  /** #rrggbb background: the scene's colour, and the fallback older versions show. */
  color: string
  /** What the scene was made as (labels and help). */
  template?: 'intro' | 'outro' | 'break'
  /**
   * Shows the montage background when the scene has no background of its own (scenes added from
   * this build on; title cards made before keep their colour). Without a montage background, or in
   * builds that don't read it, the scene shows `color`.
   */
  inherit?: boolean
  /** Phase E: a scene the app owns (kept and preserved; nothing reads it yet). */
  owner?: { by: 'app'; entitlement: string; lock: ('remove' | 'move' | 'edit')[] }
}

/** Whether a scene was inserted by the user (intro, outro, break) rather than generated. */
export const isInserted = (s: Scene): boolean => !!s.card

/**
 * One camera/audio source of a multicam group (MC-model). References a project media item; the original
 * file and its metadata are never altered. `offset` = seconds of the source that line up with group time 0
 * (positive: the source started recording earlier). Unknown fields are kept.
 */
export interface MulticamAngle {
  /** Stable id (`a<n>`), unique in its group, never reused while the angle exists. */
  id: string
  /** `MediaItem.id` of the source. A missing/offline item is reported by `angleState`, never replaced. */
  sourceId: string
  label?: string
  offset: number
  [extra: string]: unknown
}

/** A cut between angles at group time `at` (seconds); a placeholder the multicam switching UI will fill. */
export interface MulticamSwitch {
  id: string
  at: number
  angleId: string
  /** What the cut takes from the angle (absent: both). */
  take?: 'video' | 'audio' | 'both'
  [extra: string]: unknown
}

/** A group of synchronised angles. No fixed angle count (admission is a runtime resource decision). */
export interface MulticamGroup {
  /** Stable id (`mc<n>`). */
  id: string
  name: string
  angles: MulticamAngle[]
  /** Angle whose audio is the reference sound (absent: none chosen). */
  referenceAudioAngleId?: string
  switches: MulticamSwitch[]
  [extra: string]: unknown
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
  /** Overlays drawn over the panels, bottom first. Kept when the arrangement is regenerated. */
  layers?: Layer[]
  /** Titles and scripts, drawn above the overlays, bottom first. Kept when the arrangement is regenerated. */
  texts?: TextScript[]
  /** Saved random and cycle picks of effects. Kept when the arrangement is regenerated. */
  fx?: EffectState
  /** What panels show when a scene is stretched past their clips (unset: 'more'). Kept when the arrangement is regenerated. */
  stretchFill?: StretchFill
  /** Timeline markers (K10). Kept when the arrangement is regenerated. */
  markers?: Marker[]
  /** POST-SFXb: sounds spotted from markers (licence + attribution copied at placement). Additive; the marker list stays the authority. */
  sfxLinks?: SfxLink[]
  /** Multicam groups (MC-model): angle references + switch events; the clips stay ordinary. Kept when the arrangement is regenerated. */
  multicam?: MulticamGroup[]
  /**
   * Lyric timing events on the montage clock (R14-lyrics / REACH-04). Optional; stamped via
   * `requires: lyrics` when present. Kept when the arrangement is regenerated.
   */
  lyrics?: LyricEvent[]
  /**
   * Music lane lock (CE-sync-lock). Absent / false = unlocked. Kept when the arrangement is regenerated.
   */
  musicLocked?: boolean
  /**
   * Music lane sync lock (CE-sync-lock): music shifts with sync-locked panel inserts/ripple deletes via silence spacers.
   * Absent / false = off. Kept when the arrangement is regenerated.
   */
  musicSyncLock?: boolean
  /**
   * Persisted music-row hide (TL-track-state): same effect as mute for Preview/export audio; content kept.
   * Distinct from view-only hidden row prefs. Absent / false = shown. Kept on regenerate.
   */
  musicHidden?: boolean
  /**
   * Named music-row colour (TL-track-state): `#rrggbb` display tint. Absent = theme default. Kept on regenerate.
   */
  musicColor?: string
}

/**
 * An additional, independent timeline of the project (4846). The project's own `arrangement` is the
 * primary sequence (id `MAIN_SEQUENCE_ID`, never stored here), so a project without extra sequences is
 * byte-identical to an older one. Unknown fields (source timecode, reel, hash, interchange data) are kept.
 */
export interface Sequence {
  /** Stable id (`seq<n>`); never reused within a project while the sequence exists. */
  id: string
  name: string
  arrangement: Arrangement
  [extra: string]: unknown
}

export const MAIN_SEQUENCE_ID = 'main'

/** Stretched scenes: more media from the panel's sources, its own clips again, its last picture held, or the background. */
export type StretchFill = 'more' | 'loop' | 'hold' | 'black'

export type TextAlign = 'left' | 'center' | 'right'

/** How text looks. Sizes are pixels of a 1080-line picture, scaled with the output. */
export interface TextStyle {
  /** Font family: installed, imported (`Project.fonts`) or a generic one such as sans-serif. */
  font: string
  weight: number
  italic?: boolean
  size: number
  /** #rrggbb */
  color: string
  align: TextAlign
  valign: 'top' | 'middle' | 'bottom'
  /** Line spacing as a multiple of the size. */
  lineHeight: number
  letterSpacing?: number
  uppercase?: boolean
  outline?: { color: string; width: number } | null
  shadow?: { color: string; blur: number; x: number; y: number } | null
  /** A plate behind the text. */
  box?: { color: string; opacity: number; padding: number; radius: number } | null
}

/** One block of a script: what shows at once. */
export interface TextBlock {
  id: string
  text: string
  /** Seconds it shows; unset follows the script's timing rule. */
  duration?: number
  /** Seconds from the script's start (subtitle files); unset follows the previous block. */
  at?: number
}

/**
 * A title or a script: blocks shown one after another in one box. Repeats are a rule (`repeat`,
 * `loop`), never copies of the blocks.
 */
export interface TextScript {
  id: string
  name: string
  kind: 'title' | 'script'
  /** 'frame': on the whole picture; 'panel': on one panel of `scene`, cut off at its edges. */
  target: 'frame' | 'panel'
  /** Scene it belongs to (title cards, panel texts): times count from its start and stop at its end. */
  scene?: string
  panel?: number
  /** Seconds from the start of the montage, or of its scene. */
  start: number
  /** The longest it may run (a loop fills it); unset: to the end of the montage or scene. */
  span?: number
  /** Box in 0..1 of the frame or panel. */
  x: number
  y: number
  w: number
  h: number
  blocks: TextBlock[]
  /** Seconds per block (the shortest when reading speed is set). */
  perBlock: number
  /** Words per minute: longer blocks stay up long enough to read. */
  reading?: number
  /** Seconds of nothing between blocks. */
  gap: number
  /** Times the whole script plays (1 = once). */
  repeat?: number
  /** Plays again and again until its span ends. */
  loop?: boolean
  /** Per block. */
  fadeIn?: number
  fadeOut?: number
  opacity?: number
  style: TextStyle
  locked?: boolean
  hidden?: boolean
  /** Keyframes (times from the text's start; see `keyframes.ts`). */
  kf?: KeyframeMap
  /**
   * When it appears, for texts on the whole montage (not tied to a `scene`). Unset: once, at
   * `start`, for `span` (as before). Appearances are worked out from the rule, never stored.
   */
  schedule?: TextSchedule
  /**
   * Each block scrolls through its box during its showing: 'up' (credits) from below the box to
   * above it, 'left' (a ticker, on one line) from the right edge to past the left one.
   */
  scroll?: 'up' | 'left'
  /** The text as pasted or opened, before it was split into blocks (kept so it can be split again). */
  source?: string
  /**
   * Fits the blocks to a time range or to scenes, worked out again whenever the montage changes
   * (texts on the whole montage, without a repeat rule). Blocks with their own `duration` keep it.
   */
  fit?: TextFit
  /** K9: set on automatic captions (see `captions.ts`): the analysis they were made from, for stale marking. */
  captions?: { asset: string; source: string; lang: string; by: string }
}

/** 'range': the blocks share the range (by text length unless 'equal'); 'scenes': spread over the original scenes in the range. */
export interface TextFit {
  mode: 'range' | 'scenes'
  /** Montage seconds; unset: the start / the end of the montage. */
  from?: number
  to?: number
  weight?: 'length' | 'equal'
}

/**
 * A repeat rule. 'once': one appearance (at `atScene`, else at `from` + `offset`); 'scenes': at the
 * start of every `every`-th original scene (title cards never count); 'seconds': every `every`
 * seconds; 'continuous': the script loops through the range; 'whole': it stays up through the range.
 * A panel text (no `scene`) shows only in scenes that have its panel number and is hidden elsewhere.
 */
export interface TextSchedule {
  mode: 'once' | 'scenes' | 'seconds' | 'continuous' | 'whole'
  every?: number
  /** Range in montage seconds; unset: the start / the end of the montage. */
  from?: number
  to?: number
  /** Before the first appearance: seconds after `from`, or original scenes skipped ('scenes'). */
  offset?: number
  /** Original scene a 'once' text appears at (its id). */
  atScene?: string
  /** Seconds each appearance lasts (the last block stays up to fill it); unset: one play of the script. */
  duration?: number
  /** 'seconds' only. 'start' (default): `every` is measured start to start; 'gap': from the end of one appearance to the next. */
  measure?: 'start' | 'gap'
  /** Most appearances; unset: as many as fit. */
  count?: number
  /** 'trim' (default): an appearance ends where the next begins; 'allow': they may overlap. */
  overlap?: 'trim' | 'allow'
  /** Per-appearance changes, keyed by the appearance's stable id (see `scheduleOccurrences`). */
  overrides?: Record<string, OccurrenceOverride>
}

/** Changes to one appearance of a repeating text. */
export interface OccurrenceOverride {
  skip?: boolean
  /** Seconds it moves (later when positive). */
  shift?: number
  /** Seconds it lasts instead of the rule's. */
  duration?: number
  /** Its own box (0..1 of the frame or panel). */
  box?: { x: number; y: number; w: number; h: number }
  /** Its own text, by block id. */
  text?: Record<string, string>
}

export type ShapeType = 'rect' | 'ellipse' | 'triangle' | 'line' | 'arrow'

export interface ShapeStyle {
  type: ShapeType
  /** #rrggbb, or null for none. */
  fill: string | null
  stroke: string | null
  /** Outline width in pixels of a 1080-line picture (scaled with the output). */
  strokeWidth: number
  /** Corner rounding of a rectangle, 0..0.5 of its shorter side. */
  radius: number
}

/**
 * What a moving overlay does when its clip runs out before the layer ends: start again, stand on
 * the last frame, or disappear.
 */
export type LayerEnd = 'loop' | 'freeze' | 'hide'

/** The app's own animated overlays (drawn by `overlayPresets.ts`; no outside assets). */
export type OverlayPresetKind =
  | 'hearts'
  | 'spirals'
  | 'colors'
  | 'hypnotique'
  | 'fiveD'
  | 'rainbow'
  | 'twist'
  | 'circles'
  | 'colorRain'
  | 'oldVhs'
  | 'lensFlares'

export interface OverlayPreset {
  kind: OverlayPresetKind
  /** #rrggbb for presets with one main colour; unset: the preset's own. */
  color?: string
  /** 0..1; unset 0.5. */
  intensity?: number
  /** Animation speed (the loop plays this many times faster); unset 1. */
  speed?: number
  /** Varies the random placement; unset 0. */
  seed?: number
}

/**
 * How an overlay / background layer mixes with the picture under it.
 * Registry lives in `blendOps.ts` (`BLEND_MODES` / `COMPOSITE` / `FF_BLEND`).
 * 'add' sums the light (brightens, clips at white). Extended modes are classical canvas+FFmpeg pairs.
 */
import type { BlendMode } from './blendOps'
export type { BlendMode }

/** One overlay a rule repeats inside panels: a preset with its opacity and blend. */
export interface OverlayLook {
  preset: OverlayPreset
  opacity?: number
  blend?: BlendMode
}

/**
 * An overlay: a file from `Project.layerMedia`, a built-in shape, a preset, or an adjustment layer
 * (LAY-adjustment: grades everything beneath within range + mask; see `adjustmentLayers.ts`).
 */
export interface Layer {
  id: string
  name: string
  /** Item of `Project.layerMedia`; unset for a shape, preset or adjustment. */
  sourceId?: string
  shape?: ShapeStyle
  preset?: OverlayPreset
  /**
   * 'frame': positioned on the whole picture; 'panel': on one panel of `scene`, cut off at its
   * edges; 'clip': on the panel of clip `clip` while it shows (it follows the clip's moves and trims).
   * Adjustment layers (`adjustment: true` via adjustmentLayers.ts) use the same targets.
   */
  target: 'frame' | 'panel' | 'clip'
  /** Scene it belongs to (it then moves with the scene); unset: the whole montage. Panel layers need one. */
  scene?: string
  /** Panel number for panel layers. */
  panel?: number
  /** Clip instance id for clip layers. */
  clip?: string
  /** Seconds from the start of the montage, its scene, or its clip. Clip layers end with their clip at the latest. */
  start: number
  duration: number
  blend?: BlendMode
  /**
   * Vector masks + garbage mattes on this overlay (LAY-masks). Absent = none.
   * Distinct from clip `overlayMask` panel-exclusion holes. See `maskOps.ts`.
   */
  masks?: import('./maskOps').VectorMask[]
  /**
   * Optional classical luma key on this overlay (LAY-luma-key). Absent = off.
   * Linked layers share it with other look fields. See `keyOps.ts`.
   */
  key?: import('./keyOps').KeySpec
  /** Seconds into the clip where it starts (GIFs and videos). */
  in?: number
  end?: LayerEnd
  /** Box in 0..1 of the frame or panel: top-left corner and size, before rotation. */
  x: number
  y: number
  w: number
  h: number
  /** Degrees clockwise about the box centre. */
  rotation?: number
  /** 0..1; unset is 1. */
  opacity?: number
  fadeIn?: number
  fadeOut?: number
  locked?: boolean
  hidden?: boolean
  /** Layers sharing a link id share their look (source, box, rotation, opacity, fades); timing and scope stay their own. */
  link?: string
  /** Video overlays are silent unless this is on. */
  sound?: boolean
  /** Sound level in dB. */
  gain?: number
  /** Keyframes (times from the overlay's start; see `keyframes.ts`). */
  kf?: KeyframeMap
  /**
   * 3D pass (flag `compositing3d`): the scene this overlay renders (layers, meshes, camera, lights, tracks; textures are
   * not stored in the project). Absent = ordinary 2D overlay. Optional and additive: kept whole on open/save, stamped
   * via `requires: compositing3d`. See `scene3d/project.ts`.
   */
  threeD?: import('../scene3d/types').Scene3D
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
  'fpsRational',
  'fitMode',
  'letterbox',
  'background',
  'gutter',
  'quality',
  'format',
  'audioQuality',
  'batchCount',
  'shuffleEachRender',
  'loopAudio',
  'audioFadeOut',
  'transitions',
  'audioMix',
  'effects'
] as const satisfies readonly (keyof RenderSettings)[]

export type OutputKey = (typeof OUTPUT_KEYS)[number]

export function isOutputKey(key: keyof RenderSettings): key is OutputKey {
  return (OUTPUT_KEYS as readonly string[]).includes(key)
}
