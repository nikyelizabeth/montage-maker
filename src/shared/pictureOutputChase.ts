/**
 * Phase 3 glue: picture output consumes the chased transport snapshot from 3587c.
 * Single freewheel/re-lock policy stays in TimecodeChase — this module only maps
 * chase state + local transport → PictureOutputClock (no second interpolator).
 */
import type { ChaseState } from './music/timecodeChase'
import type { Fps } from './music/timebase'
import { pictureFrameIndex, type PictureOutputClock } from './pictureOutput'

/** Latest chase view from the sync pump (consumer-only). */
export interface ChaseTransportView {
  state: ChaseState
  /** Timeline seconds the chase wants (ChaseStep.targetSec). */
  targetSec: number
}

/** Audio-master transport report (same shape as main's transportSnapshot). */
export interface LocalTransportView {
  samplePosition: number
  sampleRate: number
  playing: boolean
}

/** Snapshot the picture sink follows — chased sample when locked/freewheel, else local. */
export interface ChasedTransportSnapshot {
  sample: number
  sampleRate: number
  playing: boolean
  chasing: boolean
}

/** Follow / freewheel / locking mean the picture is under chase (leader-only stays false). */
export function chaseActive(state: ChaseState): boolean {
  return state === 'locked' || state === 'freewheel' || state === 'locking'
}

/**
 * Build the chased transport snapshot.
 * Locked/freewheel with a usable targetSec → sample from chase (same locate target the transport uses).
 * Locking / idle / no chase → local audio-master sample; chasing flag only when chase is active.
 */
export function chasedTransportSnapshot(
  transport: LocalTransportView | null,
  chase: ChaseTransportView | null
): ChasedTransportSnapshot | null {
  const chasing = !!(chase && chaseActive(chase.state))
  const sr =
    transport && transport.sampleRate > 0
      ? transport.sampleRate
      : chasing && chase && chase.state !== 'locking' && Number.isFinite(chase.targetSec) && chase.targetSec >= 0
        ? 48000
        : 0
  if (!(sr > 0)) return null

  if (
    chasing &&
    chase &&
    (chase.state === 'locked' || chase.state === 'freewheel') &&
    Number.isFinite(chase.targetSec) &&
    chase.targetSec >= 0
  ) {
    return {
      sample: Math.max(0, Math.round(chase.targetSec * sr)),
      sampleRate: sr,
      playing: transport?.playing ?? true,
      chasing: true
    }
  }

  if (!transport) return null
  return {
    sample: Math.max(0, Math.trunc(transport.samplePosition)),
    sampleRate: sr,
    playing: transport.playing,
    chasing
  }
}

export function pictureClockFromChased(
  snap: ChasedTransportSnapshot,
  fps: Fps,
  offsetSamples: number
): PictureOutputClock {
  return {
    sample: snap.sample,
    sampleRate: snap.sampleRate,
    fps,
    offsetSamples,
    chasing: snap.chasing,
    playing: snap.playing
  }
}

/** Frame index for a chased (or local) snapshot — pictureFrameIndex only, no video clock. */
export function pictureFrameFromChased(
  snap: ChasedTransportSnapshot,
  fps: Fps,
  offsetSamples: number
): number {
  return pictureFrameIndex(pictureClockFromChased(snap, fps, offsetSamples))
}
