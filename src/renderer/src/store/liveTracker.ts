/** Renderer proxy for the Live auto-framing tracker. Never blocks the frame path: `track` answers at once with the last box
 * (held at most HOLD_MS), and at most every MIN_INTERVAL_MS sends one downscaled (<=320 px wide) frame to main, one in flight.
 * Frames go only to the local tracker worker; a source flagged blocked (library image) is never sent. */
import type { LiveTracker, SubjectBox } from '../../../shared/live/framing'

export const TRACK_SEND_WIDTH = 320
export const TRACK_MIN_INTERVAL_MS = 200
export const TRACK_HOLD_MS = 500

export interface LiveTrackerIpc {
  track(frame: { rgba: Uint8Array; w: number; h: number; protected?: boolean }): Promise<SubjectBox | null>
}

/** Nearest-neighbour downscale of an RGBA frame to at most `maxW` wide (aspect kept; height capped at 640). */
export function downscaleRgba(rgba: ArrayLike<number>, w: number, h: number, maxW = TRACK_SEND_WIDTH): { rgba: Uint8Array; w: number; h: number } {
  const scale = Math.min(1, maxW / w, 640 / h)
  const tw = Math.max(1, Math.floor(w * scale))
  const th = Math.max(1, Math.floor(h * scale))
  const out = new Uint8Array(tw * th * 4)
  for (let y = 0; y < th; y++) {
    const sy = Math.min(h - 1, Math.floor(((y + 0.5) * h) / th))
    for (let x = 0; x < tw; x++) {
      const sx = Math.min(w - 1, Math.floor(((x + 0.5) * w) / tw))
      const i = (sy * w + sx) * 4
      const o = (y * tw + x) * 4
      out[o] = rgba[i]!
      out[o + 1] = rgba[i + 1]!
      out[o + 2] = rgba[i + 2]!
      out[o + 3] = rgba[i + 3]!
    }
  }
  return { rgba: out, w: tw, h: th }
}

export interface RendererLiveTracker extends LiveTracker {
  /** Set while a source that must never be sent (a Library image) is being processed. */
  setBlocked(blocked: boolean): void
  /** Forget the held box and ignore replies already in flight (Stop, privacy curtain). */
  reset(): void
}

export function createRendererLiveTracker(ipc: LiveTrackerIpc, now: () => number = () => Date.now()): RendererLiveTracker {
  let held: { box: SubjectBox | null; at: number } = { box: null, at: 0 }
  let inflight = false
  let lastSent = -Infinity
  let blocked = false
  let epoch = 0
  return {
    setBlocked(b) {
      blocked = b
    },
    reset() {
      epoch++
      held = { box: null, at: 0 }
      inflight = false
    },
    async track(rgba, w, h): Promise<SubjectBox | null> {
      const t = now()
      if (!blocked && !inflight && t - lastSent >= TRACK_MIN_INTERVAL_MS) {
        lastSent = t
        inflight = true
        const e = epoch
        const frame = downscaleRgba(rgba, w, h)
        void ipc
          .track(frame)
          .then((box) => {
            if (e === epoch) held = { box, at: now() }
          })
          .catch(() => {
            if (e === epoch) held = { box: null, at: now() }
          })
          .finally(() => {
            if (e === epoch) inflight = false
          })
      }
      return now() - held.at <= TRACK_HOLD_MS ? held.box : null
    }
  }
}
