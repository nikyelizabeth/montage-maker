import type { Loudness } from '../../../shared/montage/audio'
import type { Project } from '../../../shared/types'

/**
 * Loudness measurements for normalization in the preview, by `loudnessKey`. The export measures
 * again itself; the preview only applies a measurement made for exactly the current mix.
 */
const measured = new Map<string, number | null>()
let running: string | null = null
let lastError: string | null = null
const listeners = new Set<() => void>()
let version = 0

const emit = (): void => {
  version++
  for (const l of listeners) l()
}

/** Undefined when this mix hasn't been measured; null when it was silent. */
export const measuredLufs = (key: string): number | null | undefined => (measured.has(key) ? measured.get(key)! : undefined)

export const loudnessState = (): { running: boolean; error: string | null } => ({ running: running !== null, error: lastError })

/** Changes whenever a measurement starts, ends or fails (a snapshot for `useSyncExternalStore`). */
export const loudnessVersion = (): number => version

export function onLoudness(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** Mixes the sound in the background and measures it. */
export async function measureLoudness(project: Project): Promise<Loudness | null> {
  running = 'running'
  lastError = null
  emit()
  try {
    const r = await window.api.preview.measureLoudness(project)
    if ('error' in r) {
      lastError = r.error
      return null
    }
    measured.set(r.key, r.lufs)
    return r
  } finally {
    running = null
    emit()
  }
}
