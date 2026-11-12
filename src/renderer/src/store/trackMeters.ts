import { useSyncExternalStore } from 'react'
import { nextStripLevel, resetStripLevel, sanitizeTrackMeters, SILENT_LEVEL, type StripLevel } from '../../../shared/trackMeters'
import { onAudioMeters } from './viewUi'

/**
 * MX-1: live per-track levels for the mixer strips. One subscription to the audio service's meter reports (about 10 per second)
 * shared by every strip; each strip reads only its own level. Video-only sessions never get a report, so nothing is subscribed
 * until a strip mounts.
 */
let levels = new Map<string, StripLevel>()
const listeners = new Set<() => void>()
let off: (() => void) | null = null

function ingest(m: unknown): void {
  const now = Date.now()
  const reported = new Map(sanitizeTrackMeters((m as { tracks?: unknown } | null)?.tracks).map((t) => [t.id, t]))
  const next = new Map<string, StripLevel>()
  for (const id of new Set([...levels.keys(), ...reported.keys()])) next.set(id, nextStripLevel(levels.get(id) ?? SILENT_LEVEL, reported.get(id) ?? null, now))
  levels = next
  for (const l of listeners) l()
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb)
  // DAW-CARRY-5c: in a Music mixer pop-out the editor relays the reports (`viewUi.onAudioMeters`); the editor reads its own.
  if (!off) off = onAudioMeters(ingest)
  return () => {
    listeners.delete(cb)
    if (listeners.size === 0 && off) {
      off()
      off = null
    }
  }
}

export function useStripLevel(id: string): StripLevel {
  return useSyncExternalStore(subscribe, () => levels.get(id) ?? SILENT_LEVEL)
}

/** The user clicked a strip's clip indicator: clear its latch and peak hold. */
export function resetStripClip(id: string): void {
  const cur = levels.get(id)
  if (!cur) return
  levels = new Map(levels).set(id, resetStripLevel(cur))
  for (const l of listeners) l()
}
