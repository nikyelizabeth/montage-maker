# FIX-lock-flushes-autosave
Agent: claude
Result: done

## What / why
REVIEW-1.6.8-lock-screen-ipc low finding: for an unprotected project the autosave effect cleanup cancelled the pending 1 s timer, so edits in the last second before the app locked (then profile switch from the lock screen, or quit) were lost.

## Change
- New `src/renderer/src/store/debouncedSave.ts`: trailing debounce with `schedule / flush / cancel / pending`; flush runs the pending call once, then nothing is pending (no double save).
- `src/renderer/src/App.tsx`: the `sessionTimer` ref is replaced by a `sessionSave` debounced save (same 1000 ms, same `projectLockRef` guard). A new effect keyed on `unlocked`, declared before the scheduling effect so its cleanup runs first, flushes on lock/unmount for an unprotected project. A protected project is only cancelled there: its existing path (`project.onFlush` / finishProjectLocks → flushWindow) is unchanged. The other three former `clearTimeout(sessionTimer)` sites now call `cancel()`.
- Test `test/debouncedSave.test.ts` (fake timers): edit, lock at 400 ms, saved once immediately, no second write after the timer would have fired; debounce of rapid edits still gives one write; cancel drops it.

## Checks (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/debouncedSave.test.ts`: tests 2, pass 2, fail 0.
- `npm test`: tests 2910, pass 2909, fail 0, cancelled 0 (one not counted as pass: skipped/todo).
- `npm run build`: built (main, preload, renderer).
- No in-app harness check: the flush ordering rests on React running effect cleanups in declaration order; covered by the unit test of the helper only, not by a render test of App.

## Not done / notes
- App-level wiring (cleanup order) is not unit-tested; a regression there would not be caught by the new test.
- Task file had a "Manager stop"-free header; no follow-up queue file needed.
