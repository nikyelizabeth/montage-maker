/**
 * Neutral timeline for interchange import/export (OTIO / EDL / FCP 7 XML / FCPXML).
 * Times are seconds on the output timeline. Units: at/duration/sourceIn/sourceLength in seconds;
 * speed is a unitless playback factor (1 = normal, 0 = freeze, negative = reverse); gainDb in dB.
 */

export type IxOffline = 'filler' | 'protected' | 'missing' | 'removed'

export interface IxClip {
  /** Display name in the receiving editor. */
  name: string
  /** Absolute file path; null for fillers and media that must not leave the app (protected). */
  path: string | null
  /** Why `path` is null or the file is unusable. */
  offline?: IxOffline
  kind: 'video' | 'image' | 'gif' | 'audio' | 'filler'
  /** Seconds on the output timeline where the clip starts (record in). */
  at: number
  /** Seconds it lasts on the output timeline. */
  duration: number
  /** Seconds into the source where it starts (source in). */
  sourceIn: number
  /** Playback speed (1 = normal; negative = reverse; 0 = freeze frame). */
  speed: number
  /** Natural length of the source in seconds when known (video/audio). */
  sourceLength: number | null
  /** Clip sound level in dB (0 = unchanged). */
  gainDb: number
  fadeIn?: number
  fadeOut?: number
  /** Transition into this clip from the previous one on the same track (dissolve/fade only). */
  transitionIn?: { kind: 'dissolve' | 'fade'; duration: number }
  /** Video clips only: the clip's own sound plays. */
  sound?: boolean
  /** Video clips only: the source file has a sound stream. */
  fileHasSound?: boolean
}

export interface IxTrack {
  kind: 'video' | 'audio'
  name: string
  clips: IxClip[]
}

export interface IxMarker {
  at: number
  /** Range length in seconds (0 = a point). */
  duration: number
  name: string
  /** #rrggbb */
  color: string
  note?: string
}

export interface IxTimeline {
  name: string
  fps: number
  width: number
  height: number
  duration: number
  /** Video tracks bottom first (panel 1 last / on top). */
  video: IxTrack[]
  audio: IxTrack[]
  markers: IxMarker[]
  /** What the project uses that the neutral timeline leaves out. */
  notTranslated: string[]
}

/** Result of parsing an interchange file (untrusted text → timeline + relink report). */
export interface IxParseResult {
  timeline: IxTimeline
  /** Media paths that could not be resolved or were refused (relink list). */
  missingMedia: string[]
  /** Non-fatal notes (unsupported features kept as cuts, truncated tracks, …). */
  warnings: string[]
}

export type IxFormat = 'otio' | 'edl' | 'fcpxml' | 'fcpx'
