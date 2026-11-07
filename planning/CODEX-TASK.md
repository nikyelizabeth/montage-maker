## STATE (updated 2026-11-06 by Claude)
Last commit: (cp3, see git log) 1.6.7 MIDI: GATE-MIDI-lock cp3 midiLockFlush module + capture flushForLock
Done: cp1 owner decision in spec; cp2 design review; cp3 src/main/midiLockFlush.ts (registry, single-flight, 250 ms deadline, fail-closed revoke), MidiRecordingCapture.flushForLock/lockFlusher + start refusal during flush, 5 tests in test/midiRecordingCapture.test.ts (15/15 pass, typecheck clean)
Next action: cp4 security.ts async single-flight lockAfterFlush(why) for security:lock IPC + idle auto-lock, beforeLock must call capture revoke() synchronously, then shutDown()/logout flush BEFORE documentLifetime.invalidate() (findings 1,4,5), SECURITY.md line, help, MAP, full tests, qa-engineer.
Failing: none known
Files in progress (uncommitted): none of mine (other dirty planning/app/checks files predate this task)

# Task

Status: ready
Id: GATE-MIDI-lock-durability
Release: 1.6.7
Model: sonnet
Lane: A
Owns: src/main, native/audio-service, test/midiLock, docs/spec/2026-11-06-midi-lock-decision.md
Must-not-touch: planning/, release/runner scripts, the AUDIO key exception, video-only service start rules
Tests: npm run typecheck; npm test; npm run build; npm run build:native; npm run test:native; protected disk/TEMP plaintext scan; app checks for lock/logout/quit
Depends: DAW-D3j, DAW-D8c

NOTE: the owner decision text is in planning/roadmap/DECISION-2026-11-06-midi-lock-option-A.md. In your first checkpoint append it unchanged as a section "## Owner decision (2026-11-06 17:05 PT): Option A approved" at the end of docs/spec/2026-11-06-midi-lock-decision.md and commit it.

OWNER DECISION RECORDED (2026-11-06 17:05 PT): Option A approved. Read planning/roadmap/DECISION-2026-11-06-midi-lock-option-A.md first; it is binding and overrides the earlier "needs owner / do not delay lock" wording only to the extent of a bounded (target <= 250 ms) flush on INTENTIONAL lock/logout/quit.

Implement:
- Bounded pre-revocation flush of pending MIDI events on intentional profile lock, logout and app shutdown: drain, encrypt with the existing protected path, commit durably (fsync before ACK) BEFORE the key is destroyed.
- Fail closed when the deadline passes or encryption/commit fails: lock securely, destroy keys as required, mark the recording interrupted, never expose plaintext MIDI (disk/TEMP/cache/logs/IPC).
- Native RT callback never blocks/waits/allocates/does IPC; flush works only on data already handed off to the control side.
- Distinguish intentional locks from crash/power failure/unexpected sleep (existing interrupted + recovery semantics; document in help).
- Tests: successful lock flush, interrupted (deadline) flush, encryption failure, timeout, recording recovery after each, plaintext scans.
- Minimal and compatible with the existing audio architecture. No new native encryption subsystem (Option B) unless tests prove Option A inadequate; then stop with Result: blocked and a measured report for the owner.

Do a design review first (Claude: senior-engineer + qa-engineer subagents; Codex: separate read-only review pass) and record it in planning/reports/GATE-MIDI-lock-durability.md, then implement in safe checkpoints. After validation, MIDI recording may be enabled in protected profiles, but exposure only passes through the normal REVIEW/QA/release gates (no gate relaxation, no release with critical/high open).

Retain complete original production acceptance in planning/roadmap/tasks/DAW-D3-original.md, DAW-D3a-original.md and DAW-D3j-original.md (main-owned model/armed-route/tempo/native pass authority, frozen-owner shutdown, lock/suspend/logout/quit/process death/overflow, protected disk/TEMP scans, unchanged video-only zero audio/RT rules, operation-backed overdub/punch/loop/one undo, explicit scope-bound recovery, raw retention until durable placement proof, unknown/newer/controller/SysEx acceptance, protected save-close-reopen, current help/real app screenshots). Split into 1-3 h checkpoints if needed (follow-up files numbered before 3425).

Read docs/MAP.md and touched module contracts; targeted/full/typecheck/build/native/app checks with actual output and map freshness. Commit every validated checkpoint on develop with `1.6.7 MIDI: GATE-MIDI-lock ... (<agent>)`, report and log it. Never edit release/watch/runner scripts, PAUSE, main checkout.
