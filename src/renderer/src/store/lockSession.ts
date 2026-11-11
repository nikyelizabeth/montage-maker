/**
 * Whether this window has already been unlocked once.
 *
 * A profile process is only ever started from the profile picker (Nicole / Guest / ...), so its FIRST unlock screen must not show a second
 * "Choose a profile" row. After the app has been unlocked and then locked again no picker was shown, so the lock screen carries the row.
 */
let unlockedOnce = false

export const markUnlockedOnce = (): void => {
  unlockedOnce = true
}

/** True when the unlock screen is the first screen after the picker (no chooser row), false after an in-session lock. */
export const pickerAlreadyShown = (): boolean => !unlockedOnce

/** Test hook only. */
export const resetLockSession = (): void => {
  unlockedOnce = false
}
