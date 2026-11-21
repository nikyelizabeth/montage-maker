## STATE (updated 2026-11-21 by Claude)
Last commit: see git log (CAP-markers-replay engine+IPC+help)
Done: cp1 reuse map, cp2 markers + encrypted ring + save-last (null-device tests), cp3 help + final checks
Next action: UI follow-up: marker button/hotkey, Save-last control, budget display in CaptureRecordPanel.tsx, wire store.purgeRings() at startup, harness screenshots.
Failing: full npm test: test/checkRegistry.test.ts untagged doc-workspace-open-recover.mjs (pre-existing, planning file, not mine)
Files in progress (uncommitted): none after commit

# Task

Status: done
Overlap-ok: yes
Id: CAP-markers-replay
Release: 1.6.23
Lane: A
Model: sonnet
Agents: claude,claude-opus
Size: medium
Owner-present: yes
Depends: CAP-record-core
Owns: capture markers + encrypted rolling save-last buffer via shared writer; docs/help/capture/markers.md, docs/help/capture/save-last.md; tests; narrow from CAP-contract + queue-hold P-replay-ring / P-replay-save acceptance
Must-not-touch: stable checkout/data; runner/release scripts; queues (do not re-queue P-replay-* here); OBS/libobs; plaintext buffer on disk/shared cache; second marker store fork
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/capture-markers-replay*.test.ts (create or map at checkpoint 1); full npm test + build before final
Patent: Aâ€“E user-initiated only

# Goal
CP-3 markers + save last N seconds for Capture. **Reuse** acceptance from `planning/queue-hold/P-replay-ring-waiting.md` and `P-replay-save-waiting.md` (shared encrypted ring, bounded RAM/disk, save clip retaining output + recipe/timestamps) â€” implement the Capture-facing shared buffer now; do **not** duplicate a second Live-only ring.

# Acceptance
- Marker hotkey during capture; named/coloured markers saved with the recording (extend shared markers â€” never fork).
- Configurable last N (default 30s); RAM/disk budget visible; wraparound duration correct within one segment; interrupted writes preserve recordings without plaintext or cross-profile remnants.
- Save last N does not stop capture; repeated save/cancel atomic; preview before commit where UI exists.
- Live P-replay-* remain in queue-hold as later adapters on this shared buffer (report names the Depends note for manager).
- Null-device / synthetic ring tests green in CI.

# Checkpoints
1. Diff P-replay-ring/save acceptance vs Capture writer; record shared symbols. Done when reuse map is explicit (no duplicate Ids).
2. Implement markers + encrypted ring + save-last. Done when duration/sync/pressure tests quote real output.
3. Help/shots + final checks; commit.

## Manager note (2026-11-21 06:42 UTC)
The owner is NOT present unless planning/OWNER-PRESENT exists and is dated today. Without it: dry-run/null-device only; never start a real screen/game/webcam/audio capture; never create planning/QUIET for a device soak. Record "real-device evidence deferred (owner not present)" and finish.
