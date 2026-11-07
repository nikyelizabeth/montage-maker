# GATE-MIDI-lock-durability

Agent: Claude
Result: partial (design review done, no code implemented yet)

## Commits
- f2d6a0f cp1: owner decision (Option A) appended to docs/spec/2026-11-06-midi-lock-decision.md

## Design (cp2), reviewed by senior-engineer (Sonnet, read-only): verdict "proceed with changes"
Plan: new `src/main/midiLockFlush.ts` (registry of a flusher closure, `flushMidiBeforeRevocation(deadlineMs=250)`); `security.ts` gets async single-flight `lockAfterFlush(why)` used by the `security:lock` IPC and the idle auto-lock timer (not sleep-lock); `shutDown()` and logout call the flush first. `MidiRecordingCapture` is not yet wired into the app, so the wiring ships with this change.

Accepted review findings (all binding for the implementation):
1. Run the flush BEFORE `documentLifetime.invalidate()` in `shutDown()` (index.ts ~2833) and logout (~1200), otherwise `requireCurrent()` fails every flush and Option A silently degrades. The 250 ms counts toward the quit/logout bounds.
2. A module-level `flushing` flag set synchronously at the start of `lockAfterFlush`; capture `start()` refuses while set (checked inside the capture's serialize/start, not only in IPC). Handle each phase: capturing -> stop(); starting -> revoke(); idle/finished/retained -> no-op ok; stopping -> await the serialized chain under the same deadline.
3. On timeout, `revoke()` sets `revoked` synchronously but `retain()` queues behind the in-flight stop(). Verify the journal writer uses its own key copy (not a lazy read of `dataKey`); test that nothing is acked/exposed after a timeout and that a slow stop completing after key erase writes nothing.
4. The final `lock(why)` runs in `finally`, idempotent against a preempting synchronous `lock()`. `beforeLock` (index.ts ~2603) must also call the registered capture's `revoke()` synchronously.
5. Single-flight promise; idle interval guarded; no idle re-check after the flush starts; do not touch `lockSeq`; `confirmLock()` runs before the flush; the IPC reply may arrive up to 250 ms later; the renderer sees "unlocked" during the window.
6. Add one line to docs/SECURITY.md about the bounded window. No key or packet bytes in the registry or logs; idempotent unregister.
7. Tests: start refused during flush, second lock mid-flush, idle re-entrance, quit/logout ordering, slow stop after key erase, plus success/deadline/encryption failure/timeout/recovery and TEMP plaintext scans.

## Not done / next
Implement per the list above in 1-3 h checkpoints (module + capture phases + tests; security.ts lockAfterFlush + IPC/idle wiring; shutDown/logout ordering; SECURITY.md/help; full test, native, build, MAP, qa-engineer). Nothing was run beyond reading code; no tests executed this session. MIDI recording stays hidden.
