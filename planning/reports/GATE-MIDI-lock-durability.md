# GATE-MIDI-lock-durability

Agent: Claude
Result: done (Option A flush implemented and validated; registering the capture's flusher is deferred to the task that first instantiates a production MidiRecordingCapture, since none exists; MIDI recording stays hidden)

## Commits
f2d6a0f cp1 owner decision; 200be48 cp2 design review; 34cc454 cp3 midiLockFlush + capture flushForLock; af37016 cp4 lockAfterFlush, sync revoke, shutDown/sign-out ordering; 767d8d9 cp5a plaintext scan + timeout/failure recovery tests; cp5b (this commit) tray-lock fix, stale source-regex tests, help note, MAP.

## Design (cp2, senior-engineer): accepted findings 1-7
Flush before `documentLifetime.invalidate()` in shutDown/logout; `flushing` flag refuses start; timeout revokes synchronously; final lock idempotent; single-flight; SECURITY.md line; tests. All implemented (see commits).

## Validation (real output)
- `npm run typecheck`: clean.
- `npm test`: tests 2385, pass 2384, skipped 1, fail 0 (after updating three stale source-regex assertions in test/owners.test.ts and test/workspace.test.ts for `await flushed` and `revokeMidiNow()`).
- `npm run build`: ok. `planning/hw.ps1 test-native`: 48 pass, 0 fail.
- `test/midiLockAfterFlush.test.ts` + `test/owners.test.ts`: 10/10 pass. midiRecordingCapture 18/18 (cp5a).
- Plaintext scan/TEMP and recovery after success, deadline, encryption failure, timeout: covered in midiRecordingCapture tests.
- App checks for lock/logout/quit not run: no production capture to exercise; MIDI recording is hidden.

## qa-engineer (Sonnet) review
Verdict: fix one gap, then ready. Accepted and fixed: tray "Lock now" used plain `lock()`; now `lockAfterFlush` (index.ts), source assertion test added. Lock-on-minimize intentionally stays plain `lock()` (not an intentional-lock durability case; decision recorded here).
Deferred (follow-ups): more tests for auto-lock calling lockAfterFlush, second call sharing the deadline, shutDown twice / signOut then shutDown, per-phase real-capture tests via lockFlusher(), unregister on capture dispose. Reviewer did not read the capture tests.

## Deferred risks / next
- `registerMidiFlusher(capture.lockFlusher())` must be wired where MIDI recording is first instantiated, with the manual checks: lock with live take, stalled native process, quit, Windows sign-out.
- Help note added to docs/help/music/recording.md (intentional lock versus crash); no screenshot, as nothing visible changed.
- Gate still needs normal REVIEW/QA/release passes before MIDI is exposed.
