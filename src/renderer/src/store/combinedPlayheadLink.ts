import { useSyncExternalStore } from 'react'
import { SAMPLE_RATES, secondsToSamples as timebaseSecondsToSamples } from '../../../shared/music/timebase'
import { locateMusic, setMusicPlayhead } from './musicTransport'
import { linkLocateAllowed } from './monitorRecord'

/** The linked playhead time (seconds) the one Combined overlay draws; written by the video timeline's draw loop. */
let shownSeconds = 0
const shownListeners = new Set<() => void>()
export function setCombinedPlayheadSeconds(t: number): void {
  if (t === shownSeconds) return
  shownSeconds = t
  shownListeners.forEach((l) => l())
}
export const useCombinedPlayheadSeconds = (): number =>
  useSyncExternalStore(
    (l) => (shownListeners.add(l), () => void shownListeners.delete(l)),
    () => shownSeconds
  )

/**
 * Combined Studio playhead link (UI state only, no audio-thread or IPC change beyond the existing `locate`).
 * The video timeline keeps its playhead in seconds (frame-snapped); the music transport keeps samples. While a Combined
 * Studio is mounted, a scrub from either side moves both, so one Playhead element is truthful. A scrub on the video side
 * calls the music locate; a scrub on the music side calls the registered video seek. Neither side re-triggers the other.
 * Sample conversion uses `timebase.ts` (FC3 contract); UI clamps non-positive times to 0.
 */
function linkedSecondsToMusicSamples(t: number, sr: number): number {
  if (!Number.isFinite(t) || t <= 0) return 0
  if (!(SAMPLE_RATES as readonly number[]).includes(sr)) return 0
  return timebaseSecondsToSamples(t, sr)
}

/** Music samples to a video time: frame-snapped and kept inside the montage (last frame at most). */
export function samplesToVideoSeconds(samples: number, sr: number, fps: number, videoDuration: number): number {
  const end = Math.max(0, videoDuration - 1 / fps)
  const t = sr > 0 ? samples / sr : 0
  return Math.min(end, Math.max(0, Math.round(t * fps) / fps))
}

type VideoSeek = (seconds: number) => void
type Link = { seekVideo: VideoSeek; fps: number; duration: number }
let link: Link | null = null
/** The project's music sample rate, published by the arrangement (the video side has no music section). */
let sampleRate = 48000
export const setLinkSampleRate = (sr: number): void => {
  if (sr > 0) sampleRate = sr
}
export const linkSampleRate = (): number => sampleRate

/** The Combined video timeline registers how to seek itself (without echoing back to the music side). Returns the unregister. */
export function registerCombinedLink(l: Link): () => void {
  link = l
  return () => {
    if (link === l) link = null
  }
}
export const combinedLinkActive = (): boolean => link !== null
export const combinedLinkDuration = (): number => link?.duration ?? 0
export const combinedLinkFps = (): number => link?.fps ?? 30

/** A scrub of the one Combined playhead: the video seeks (frame-snapped), the music follows to the same second. */
export function scrubCombined(seconds: number): void {
  if (!link) return
  link.seekVideo(seconds)
  videoSeekedLinked(Math.max(0, Math.round(seconds * link.fps) / link.fps))
}

/**
 * Video scrub/seek -> music playhead (sync shown position at once; the engine locate follows). While a take records the
 * music transport is left alone (a locate would move the take's audio away from where it is placed); the picture alone
 * moves, and the transport follower brings it back to the recording position.
 */
export function videoSeekedLinked(seconds: number): void {
  if (!linkLocateAllowed()) return
  const samples = linkedSecondsToMusicSamples(seconds, sampleRate)
  setMusicPlayhead(samples)
  void locateMusic(samples)
}

/** Music scrub/seek -> video playhead (frame-snapped). Returns the video time used, or null when no video side is linked. */
export function musicSeekedLinked(samples: number): number | null {
  if (!link) return null
  const t = samplesToVideoSeconds(samples, sampleRate,link.fps, link.duration)
  link.seekVideo(t)
  return t
}
