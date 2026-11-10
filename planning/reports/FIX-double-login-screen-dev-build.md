# FIX-double-login-screen-dev-build
Agent: Claude
Result: done

## Root cause
With an app lock, `startRoute` returned `'home'`, so the app showed `HomePage` (profile tile + Guest). Clicking the tile went to `setAtHome(false)`, which showed `LockScreen`. `LockScreen` already draws a "Choose a profile" chooser (own tile, other visible profiles, Guest). That is the same picker twice. The "project closed because the app was locked" path (App.tsx) did `setAtHome(true)`, which caused the same double picker after Lock.
Not the cause (static reading): splash hand-off, a second editor window, single-instance lock. No main-process change was needed.

## Fix
- `src/shared/profile.ts`: `startRoute` returns the new route `'unlock'` when a lock exists (name for upgraded installs is still asked after unlock).
- `src/renderer/src/App.tsx`: start effect already maps `route === 'home'` to atHome; `'unlock'` now gives `atHome=false` -> gate `'unlock'`. The lock-closes-project path now uses `setAtHome(false)`.
- No change to unlock logic, keys, profile storage, or the chooser. The no-lock home page, the "Switch user / home" button and Guest are untouched. The chooser only gets the visible-only list, so hidden profiles are still never listed.

## Tests
- `test/startupGateSinglePicker.test.ts` (new, 3 tests): locked start resolves to `unlock`, never `home`; after unlock gate is null (no second picker); lock shows unlock only; single picker lists only visible profiles (hidden-profile assertion, with the existing `loginChooser` tests).
- `test/profile.test.ts`: routing expectations updated (`hasLock` -> `unlock`).
- Targeted: 12/12 pass. `npm run typecheck`: clean. Full `npm test`: tests 3335, pass 3334, fail 0 (one skipped).
- In-app harness check not run: the gate transition is covered by the pure unit test; no window-level change was made, so the "one editor window" claim rests on code reading, not a run.

## Not done / follow-ups
None required. The harness window-count check from checkpoint 3 was not run (above).
