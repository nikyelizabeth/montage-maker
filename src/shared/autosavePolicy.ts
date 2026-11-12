/** How long the session autosave waits after the last edit (setting `autosaveSeconds`, 5 to 600; unset = 60 s). */
export const AUTOSAVE_DEFAULT_SECONDS = 60
export const AUTOSAVE_MIN_SECONDS = 5
export const AUTOSAVE_MAX_SECONDS = 600

export function autosaveSecondsFor(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return AUTOSAVE_DEFAULT_SECONDS
  return Math.min(AUTOSAVE_MAX_SECONDS, Math.max(AUTOSAVE_MIN_SECONDS, Math.floor(value)))
}

export function autosaveDelayMs(value: unknown): number {
  return autosaveSecondsFor(value) * 1000
}
