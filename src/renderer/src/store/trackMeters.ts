import { useSyncExternalStore } from 'react'
import { nextStripLevel, resetStripLevel, sanitizeTrackMeters, SILENT_LEVEL, type StripLevel } from '../../../shared/trackMeters'
import { onAudioMeters } from './viewUi'

/**
 * MX-1: live per-track levels for the mixer strips. One subscription to the audio service's meter reports (about 10 per second)
 * shared by every strip; each strip reads only its own level. Video-only sessions never get a report, so nothing is subscribed
 * until a strip mounts.
 */
let levels = new Map<string, StripLevel>()
/** Gain reduction (dB, <= 0) per insert position of each track in the latest report; [] = reported, nothing reducing. */
let insertGr = new Map<string, readonly number[]>()
const listeners = new Set<() => void>()
let off: (() => void) | null = null

function ingest(m: unknown): void {
  const now = Date.now()
  const reported = new Map(sanitizeTrackMeters((m as { tracks?: unknown } | null)?.tracks).map((t) => [t.id, t]))
  const next = new Map<string, StripLevel>()
  for (const id of new Set([...levels.keys(), ...reported.keys()])) next.set(id, nextStripLevel(levels.get(id) ?? SILENT_LEVEL, reported.get(id) ?? null, now))
  levels = next
  insertGr = new Map([...reported].map(([id, t]) => [id, t.gr ?? []]))
  for (const l of listeners) l()
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb)
  // DAW-CARRY-5c: in a Music mixer pop-out the editor relays the reports (`viewUi.onAudioMeters`); the editor reads its own.
  if (!off) off = onAudioMeters(ingest)
  return () => {
    listeners.delete(cb)
    if (listeners.size === 0 && off) {
      // a bridge without meter events (jsdom test stubs) may hand back no unsubscribe function
      if (typeof off === 'function') off()
      off = null
    }
  }
}

export function useStripLevel(id: string): StripLevel {
  return useSyncExternalStore(subscribe, () => levels.get(id) ?? SILENT_LEVEL)
}

/**
 * Live gain reduction (dB, <= 0) of the insert at chain position `pos` of track `id` (the service reports positions in chain
 * order, trailing zeros trimmed). Null while the track is not in the latest meter report (service off, video-only session).
 */
export function insertGrOf(id: string, pos: number): number | null {
  const gr = insertGr.get(id)
  return gr ? gr[pos] ?? 0 : null
}
export function useInsertGr(id: string, pos: number): number | null {
  return useSyncExternalStore(subscribe, () => insertGrOf(id, pos))
}

/** The user clicked a strip's clip indicator: clear its latch and peak hold. */
export function resetStripClip(id: string): void {
  const cur = levels.get(id)
  if (!cur) return
  levels = new Map(levels).set(id, resetStripLevel(cur))
  for (const l of listeners) l()
}
