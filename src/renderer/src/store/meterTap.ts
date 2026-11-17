import { sanitizeLoudness, type LoudnessReading } from '../../../shared/audioProtocol'

/**
 * Master loudness + scopes analysis on/off (mastering panel). Only a running engine is switched; metering never starts the
 * audio service. The reply carries the engine's reading at once; meters events follow while audio runs.
 */
export async function setMasterAnalysis(on: boolean): Promise<{ ok: true; loudness: LoudnessReading | null } | { ok: false; error: string }> {
  const r = (await window.api.audio.loudnessTap(on)) as { ok?: boolean; error?: string; loudness?: unknown } | null
  if (!r?.ok) return { ok: false, error: r?.error ?? 'The audio engine did not answer.' }
  return { ok: true, loudness: sanitizeLoudness(r.loudness) }
}
