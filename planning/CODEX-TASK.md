## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (FIX-1.6.7-test-gaps)
Done: items 1-6 (tests + 2 fixes), report planning/reports/FIX-1.6.7-test-gaps.md
Next action: none; QA-1.6.7 follows in the queue.
Failing: none
Files in progress (uncommitted): none from this task

# Task

Status: done
Model: sonnet
Id: FIX-1.6.7-test-gaps
Lane: A
Size: medium
Depends: REVIEW-1.6.7
Tests: npm run typecheck + the test files named per item; full npm test once before the last commit.
Owns: test/midiRecordingCapture.test.ts, test/midiLockAfterFlush.test.ts, test/midiCaptureHost.test.ts, test/midiTakePlacement.test.ts, test/rollingBackup.test.ts, new test/*.test.ts for these items, and the minimal src/main fixes the tests expose (src/main/midiRecordingCapture.ts, midiRecordingStore, midiTakePlacement, rollingBackup, projects.ts).
Must-not-touch: encryption/keyring policy, RT audio code, watcher/release scripts.

## Goal
Close the six test gaps deferred by qa-engineer in planning/reports/REVIEW-1.6.7.md (session 3), before QA-1.6.7. Write each test first; if it exposes a defect, fix it minimally in the same commit. Never weaken or quarantine any existing test.

1. Lock arriving during journal fsync/close: flushForLock must fail closed or complete, never report success with an unflushed tail. Also add the regression test for the `stopping` phase fix (flushForLock throws unless phase is `finished`).
2. Placing a journal whose end reason is `overflow`: clip is placed, marked interrupted, held notes closed, no duplicate on replay.
3. Multi-route / multi-track capture and out-of-punch replay: events land on the right track/route; events outside the punch range are not placed.
4. Replay guard: a journal whose clip was deleted by the user (same journalId) is not re-placed, and the placed marker survives.
5. sealPlainRollingBackups with a corrupt plain copy: the corrupt file is kept (not deleted), the others are sealed, no plaintext is left for the good ones, and the error is reported.
6. The 250 ms lock deadline for a large take: flush of a large journal either finishes inside the deadline or fails closed at it; lock still completes.

## Done when
Each item has a passing test (quote real output), typecheck clean, report planning/reports/FIX-1.6.7-test-gaps.md with `Agent:` and `Result:`, HANDOFF updated if any src behaviour changed. Manual checks (real-device lock/kill mid-take, native soak) stay with QA-1.6.7.

## Rules
Same as REVIEW-1.6.7 (see planning/CURRENT-RULES.md). Commit subject: `1.6.7 MIDI: FIX-1.6.7-test-gaps ... (Claude)`.
