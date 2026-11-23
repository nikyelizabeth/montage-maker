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

if (typeof window !== 'undefined') {
  ;(window as unknown as { __mmMixTools?: unknown }).__mmMixTools = { put: putDecodedMixAnalysis, clear: clearDecodedMixAnalysis }
}
