## STATE (updated 2026-11-08 by claude)
Last commit: see git log (FIX-lock-flushes-autosave)
Done: CP1, CP2
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: FIX-lock-flushes-autosave
Release: 1.6.8
Lane: A
Size: small
Depends: REVIEW-1.6.8-lock-screen-ipc
Owns: src/renderer/src/App.tsx (autosave/lock effect only), tests for it
Must-not-touch: registry format, crypto, hidden-profile handling, PIN/password verification, auto-lock timing, src/main security

# Goal
REVIEW-1.6.8-lock-screen-ipc (low finding, App.tsx ~541-550): for an UNPROTECTED project the lock effect's cleanup cancels the pending 1 s autosave timer, so edits made in the last second before locking are lost if the profile is then switched from the lock screen (profiles:switchFromLock) or the app quits. Since 1.6.8 adds switching from the lock screen, fix it: when the lock engages (or the effect cleans up for any reason other than unmount-after-save), run the pending autosave immediately (flush) instead of dropping it. Protected projects keep their existing flush at lock (finishProjectLocks â†’ flushWindow); do not change that path.

Reading rule: Grep plus offset/limit; never Read styles.css or TimelineView.tsx whole.

## Checkpoints
1. Change the cleanup to flush a pending autosave (await-safe, no double save, no save after the project was closed). Add a focused test (fake timers): edit â†’ lock within 1 s â†’ autosave written once.
2. `npm run typecheck`, the new test, `npm test`, `npm run build`. Commit; report planning/reports/FIX-lock-flushes-autosave.md.

Done when the test proves the edit is saved on lock and the full suite passes.
