## STATE (updated 2026-11-08 by claude)
Last commit: see git log (REVIEW-1.6.8-lock-screen-ipc)
Done: checks 1-5 PASS, report written
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: REVIEW-1.6.8-lock-screen-ipc
Release: 1.6.8
Lane: A
Size: small
Depends: REVIEW-1.6.8
Owns: planning/reports/REVIEW-1.6.8-lock-screen-ipc.md (fixes only if small and inside the files below)
Must-not-touch: registry file format, crypto, hidden-profile handling, PIN/password verification, auto-lock

# Goal
Focused security review of the two IPC handlers added by UX-login-profile-chooser (commit f7f40c49), both callable while the app is LOCKED, plus the f9q renderer polish. Use the senior-engineer review approach. Reading rule: Grep plus offset/limit; never Read styles.css or TimelineView.tsx whole.

## Check
1. `profiles:chooser` (src/main/index.ts ~1313, src/shared/loginChooser.ts): returns only {id, displayName, avatar, protected}; hidden profiles never appear, are not counted and do not change timing (peekVisible must not touch hidden slots or run any crypto); hidden/guest/non-profile process gets an empty list; unlisted/expired entries excluded; nothing from inside another profile's folder is read.
2. `profiles:switchFromLock` (~1321): someone at the lock screen can end the signed-in session without the PIN. Confirm this cannot lose data: unsaved project edits, recordings, exports, renders, MIDI/audio engine state must be saved or the call refused (check what `runningWork()` covers and whether dirty-but-idle projects are autosaved by `shutDown('logout')`). No profile content is revealed and the lock is not bypassed (the picker reopens locked). If it can lose unsaved work, make it refuse when there are unsaved edits (same message style) and add a test.
3. Preload exposes only these two new calls with no arguments; the renderer cannot pass an id to `switchFromLock`.
4. Both handlers are registered with the "allowed while locked" flag deliberately and nothing else gained that flag.
5. LoginTiles/LockScreen render only the 4 fields; no profile path, recent project or settings shown for other tiles.

## Done when
planning/reports/REVIEW-1.6.8-lock-screen-ipc.md lists each check PASS/FAIL with file:line evidence, any fix is committed with tests (`npm run typecheck`, targeted tests, `npm test`), and there are 0 open critical/high findings. Larger fixes: queue `3445c-...` before QA.
