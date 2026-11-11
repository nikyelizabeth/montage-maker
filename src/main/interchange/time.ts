/** Frame maths shared by the interchange writers (frames are what editors count; seconds are ours). */
import type { IxClip, IxTrack } from './model'

export interface Rate {
  /** Whole frames per timecode second (30 for 29.97). */
  timebase: number
  /** 1000/1001 rates (23.976, 29.97, 59.94). */
  ntsc: boolean
  /** Exact frames per second. */
  fps: number
}

export function rateOf(fps: number): Rate {
  const f = fps > 0 && Number.isFinite(fps) ? fps : 30
  const timebase = Math.max(1, Math.round(f))
  const ntsc = Math.abs(f - (timebase * 1000) / 1001) < 0.005 && Math.abs(f - timebase) > 0.005
  return { timebase, ntsc, fps: ntsc ? (timebase * 1000) / 1001 : f }
}

export const toFrames = (seconds: number, r: Rate): number => Math.round(seconds * r.fps + 1e-9)

/** Non-drop-frame timecode HH:MM:SS:FF of a frame count. */
export function timecode(frames: number, r: Rate): string {
  const f = Math.max(0, Math.round(frames))
  const tb = r.timebase
  const pad = (n: number): string => String(n).padStart(2, '0')
  const ff = f % tb
  const s = Math.floor(f / tb)
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(ff)}`
}

/** One clip of a track placed on whole frames. */
export interface Placed {
  clip: IxClip
  /** Record in/out, frames (out exclusive). */
  from: number
  to: number
  /** Source in, frames. */
  srcIn: number
  /** Source frames used (|speed| × length; 1 for a freeze frame). */
  srcLen: number
}

/**
 * The track's clips on whole frames, in time order, never overlapping (rounding can make two clips
 * share a frame; the later one starts after the earlier one). Fillers and zero-length clips are dropped.
 */
export function placeTrack(t: IxTrack, r: Rate): Placed[] {
  const out: Placed[] = []
  let cursor = 0
  for (const clip of [...t.clips].sort((a, b) => a.at - b.at)) {
    if (clip.kind === 'filler') continue
    const from = Math.max(cursor, toFrames(clip.at, r))
    const to = toFrames(clip.at + clip.duration, r)
    if (to <= from) continue
    const len = to - from
    const srcLen = clip.speed === 0 ? 1 : Math.max(1, Math.round(len * Math.abs(clip.speed)))
    out.push({ clip, from, to, srcIn: toFrames(clip.sourceIn, r), srcLen })
    cursor = to
  }
  return out
}

/** Linear gain of a dB value (editors store levels as amplitude multipliers). */
export const linear = (db: number): number => (Number.isFinite(db) ? Math.pow(10, db / 20) : 0)
