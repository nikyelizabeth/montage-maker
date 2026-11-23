import { useSyncExternalStore } from 'react'
import type { AnalysisData } from '../../../../shared/music/analysis'
import type { MixAnalysisLookup } from '../../../../shared/music/mixToolsMeasure'

type Decoded = Pick<AnalysisData, 'sampleRate' | 'hopSize' | 'rms' | 'bands'>

/**
 * In-memory decoded level analysis by media id for the Mix assistant (same pattern as the beat map's decoded store).
 * Never persists and never leaves the renderer: protected values stay decrypted only while held here, and nothing in the
 * Mix assistant sends audio or analysis anywhere (no provider path exists).
 */
const decodedByMedia = new Map<string, Decoded>()
let epoch = 0
const listeners = new Set<() => void>()
const emit = (): void => {
  epoch += 1
  listeners.forEach((l) => l())
}

export function putDecodedMixAnalysis(mediaId: string, data: Decoded | null): void {
  if (!mediaId) return
  if (!data) decodedByMedia.delete(mediaId)
  else decodedByMedia.set(mediaId, { sampleRate: data.sampleRate, hopSize: data.hopSize, rms: data.rms, bands: data.bands })
  emit()
}

export function clearDecodedMixAnalysis(): void {
  if (!decodedByMedia.size) return
  decodedByMedia.clear()
  emit()
}

export const decodedMixAnalysis = (): MixAnalysisLookup => decodedByMedia

/** Re-renders when the held analysis changes. */
export function useDecodedMixAnalysisVersion(): number {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => epoch
  )
}

/**
 * Harness-only global `__mmMixTools` (put / clear; the Mix assistant adds `mediaIds`): installed only when main reports
 * test hooks on (unpackaged + MM_TEST_HOOKS=1 + isolated data), absent in normal and packaged runs.
 */
export function installMixToolsTestGlobal(testHooks: boolean | undefined, target: object): boolean {
  if (testHooks !== true) return false
  ;(target as { __mmMixTools?: unknown }).__mmMixTools = { put: putDecodedMixAnalysis, clear: clearDecodedMixAnalysis, mediaIds: () => mediaIdsNow() }
  return true
}

/** The mounted Mix assistant tells the harness global which media ids it reads (ids only; no audio, no paths). */
let mediaIdsNow: () => string[] = () => []
export function setMixToolsMediaIds(fn: (() => string[]) | null): void {
  mediaIdsNow = fn ?? (() => [])
}
if (typeof window !== 'undefined') {
  try {
    void window.api?.flags?.()
      .then((f) => { installMixToolsTestGlobal(f?.testHooks, window) })
      .catch(() => { /* no flags bridge: keep the global absent */ })
  } catch {
    /* no preload bridge in this window */
  }
}
