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
/** MX5d: gain reduction (dB, <= 0) each hosted plugin effect that reports one gives; slots that report none are left out. */
let pluginGr = new Map<string, readonly number[]>()
const listeners = new Set<() => void>()
let off: (() => void) | null = null

function ingest(m: unknown): void {
  const now = Date.now()
  const reported = new Map(sanitizeTrackMeters((m as { tracks?: unknown } | null)?.tracks).map((t) => [t.id, t]))
  const next = new Map<string, StripLevel>()
  for (const id of new Set([...levels.keys(), ...reported.keys()])) next.set(id, nextStripLevel(levels.get(id) ?? SILENT_LEVEL, reported.get(id) ?? null, now))
  levels = next
  insertGr = new Map([...reported].map(([id, t]) => [id, t.gr ?? []]))
  pluginGr = new Map([...reported].map(([id, t]) => [id, (t.pgr ?? []).filter((v): v is number => v !== null)]))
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

/**
 * Deepest live gain reduction (dB, <= 0) for strip `id` from the latest meters `gr` array.
 * Null while the track is absent from the report OR the report carried no `gr` field (never invent 0 dB).
 * MX5d: the deepest of the built-in inserts and the hosted plugins that report a value; a plugin that reports none adds nothing.
 */
export function stripGrOf(id: string): number | null {
  const all = [...(insertGr.get(id) ?? []), ...(pluginGr.get(id) ?? [])]
  if (all.length === 0) return null
  return Math.min(0, ...all)
}
export function useStripGr(id: string): number | null {
  return useSyncExternalStore(subscribe, () => stripGrOf(id))
}

/** The user clicked a strip's clip indicator: clear its latch and peak hold. */
export function resetStripClip(id: string): void {
  const cur = levels.get(id)
  if (!cur) return
  levels = new Map(levels).set(id, resetStripLevel(cur))
  for (const l of listeners) l()
}

/**
 * MIX-v3-suite-gaps (Suite 528 / 353): clear every strip's clip latch, clip count, max peak and peak hold at once (view only;
 * the engine keeps metering). Returns how many strips had clipped, for the status line.
 */
export function resetAllStripClips(): number {
  let clipped = 0
  const next = new Map<string, StripLevel>()
  for (const [id, cur] of levels) {
    if (cur.clip || cur.clips > 0) clipped++
    next.set(id, resetStripLevel(cur))
  }
  levels = next
  for (const l of listeners) l()
  return clipped
}

/** Tests: feed one meter report through the same path the audio service uses. */
export const ingestTrackMetersForTest = (m: unknown): void => ingest(m)
