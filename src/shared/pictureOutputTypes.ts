/**
 * Shared picture-output types and fixed reference colours. Leaf module (imports only ./music/timebase types)
 * so pictureOutput.ts and pictureOutputOverlays.ts never import each other.
 */
import type { Fps } from './music/timebase'

/** Audio-master clock snapshot consumed by the picture sink (design §3.2). */
export interface PictureOutputClock {
  /** Project timeline sample from the audio engine (or chased transport). */
  sample: number
  sampleRate: number
  fps: Fps
  /** Positive = picture late vs sound → show an earlier frame. */
  offsetSamples: number
  /** When chase is locked (3587c), sample already reflects chased position. */
  chasing: boolean
  playing: boolean
}

/**
 * Fixed colours for the picture output window. It is a calibrated reference signal (black / white flash,
 * fixed overlay hues) shown on an external display, so it deliberately does not follow the app theme.
 */
export const PICTURE_OUTPUT_COLORS = {
  idleBg: '#000',
  idleText: '#e8e8e8',
  flashBg: '#fff',
  flashText: '#000',
  safeAction: 'rgba(0,255,128,0.55)',
  safeTitle: 'rgba(255,200,0,0.55)',
  streamer: 'rgba(255, 80, 80, 0.85)',
  punchRing: '#fff',
  punchHalo: 'rgba(255,80,80,0.9)'
} as const
