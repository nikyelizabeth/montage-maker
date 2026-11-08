/**
 * Saved "low-latency buffer while recording" setting (task AUDIO-recording-preset-wiring). Electron-free: the store is injected so
 * tests can drive it. The real store is an app JSON file, which is encrypted automatically in a protected profile (like the device choice).
 * Anything unreadable or invalid becomes the default (off, 128 frames).
 */
import { DEFAULT_RECORDING_PRESET, normalizeRecordingPreset, type RecordingPreset } from '../shared/audioDevices'

export interface PresetStore {
  read: () => Promise<unknown>
  write: (v: RecordingPreset) => Promise<void>
}

export async function loadRecordingPreset(store: PresetStore): Promise<RecordingPreset> {
  try {
    return normalizeRecordingPreset(await store.read())
  } catch {
    return { ...DEFAULT_RECORDING_PRESET }
  }
}

/** Validates and saves. Junk input is refused (nothing is written) rather than silently replaced. */
export async function saveRecordingPreset(store: PresetStore, raw: unknown): Promise<{ ok: true; value: RecordingPreset } | { ok: false; error: string }> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return { ok: false, error: 'That recording buffer setting is not valid.' }
  const v = normalizeRecordingPreset(raw)
  try {
    await store.write(v)
  } catch {
    return { ok: false, error: 'The recording buffer setting could not be saved.' }
  }
  return { ok: true, value: v }
}
