/**
 * Offline process state stored on a clip (R12b-offline-processing), the model side. Pure and Electron-free; `model.ts` imports it
 * (so it must not import `model.ts` values) to validate the optional `clip.offline` key and to run `setClipOffline`.
 *
 * Like a stretched clip, a processed clip plays a DERIVED music source rendered once from the ORIGINAL range (`base`) through the
 * enabled steps of `history` (see offlineProcess.ts). The original is never written. `key` names the render (original source +
 * range + sample rate + history), so a source with the same `offlineKey` is reused instead of rendering again.
 * Older projects have no `offline` key and stay valid; the key is additive and optional (project format: requires-feature).
 */
import { historyLength, historyProblem, type OfflineHistory } from './offlineProcess'

export interface ClipOffline {
  /** The ORIGINAL audio range the render came from (`media` has the shape of the music model's `MediaRef`). */
  base: { media: { kind: 'project' | 'library' | 'music'; id: string }; sourceStart: number; length: number }
  history: OfflineHistory
  key: string
  [unknown: string]: unknown
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isSampleCount = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 200

/** Reason why a stored `clip.offline` cannot be used, or null. */
export function clipOfflineProblem(raw: unknown): string | null {
  if (!isObj(raw)) return 'offline is not an object'
  const b = raw.base
  if (!isObj(b) || !isObj(b.media) || (b.media.kind !== 'project' && b.media.kind !== 'library' && b.media.kind !== 'music') || !isId(b.media.id)) return 'offline base media is invalid'
  if (!isSampleCount(b.sourceStart) || !isSampleCount(b.length) || b.length < 1) return 'offline base range is invalid'
  if (typeof raw.key !== 'string' || !/^[0-9a-f]{16,64}$/.test(raw.key)) return 'offline key is invalid'
  return historyProblem(raw.history)
}

/** 64-bit FNV-1a as 16 hex digits (pure, deterministic; names a render, not a secret). */
function fnv64(text: string): string {
  let h = 0xcbf29ce484222325n
  const prime = 0x100000001b3n
  for (let i = 0; i < text.length; i++) {
    h ^= BigInt(text.charCodeAt(i))
    h = (h * prime) & 0xffffffffffffffffn
  }
  return h.toString(16).padStart(16, '0')
}

/** The render key: original source identity + base range + section rate + the ENABLED steps (disabled steps do not change the audio). */
export function offlineKey(source: { id: string; contentHash?: string } | null, base: ClipOffline['base'], sampleRate: number, history: OfflineHistory): string {
  const steps = history.filter((s) => s.enabled).map((s) => JSON.stringify(s.op, Object.keys(s.op).sort())).join(';')
  return fnv64(['o1', base.media.kind, base.media.id, source?.contentHash ?? '', base.sourceStart, base.length, sampleRate, steps].join('|'))
}

/** Length in samples of the processed clip (only time stretch changes it). */
export function offlineOutputLength(baseLength: number, history: OfflineHistory): number {
  return historyLength(baseLength, history)
}

/** True when no enabled step remains: the clip plays its original audio. */
export const isOfflineNeutral = (history: OfflineHistory): boolean => !history.some((s) => s.enabled)
