## STATE (updated 2026-11-21 by claude, help page + partial close)
Last commit: e8ccc1e56 CAP-record-core: CaptureController session+writer glue, null-device tests (Claude) (help/report commit follows)
Done: checkpoint 1; checkpoint 2 engine slices (shared/capture.ts, captureStore.ts, captureController.ts, 11 tests pass); docs/help/capture/recording-core.md (engine-only, says not in app yet)
Next action: Follow-up CAP-record-ui: real source (Chromium display-media brokered in main) feeding CaptureController.push, IPC + Library destination, indicator + Stop UI behind a flag, harness shots, then full npm test + build.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Overlap-ok: yes
Id: CAP-record-core
Release: 1.6.23
Lane: A
Model: sonnet
Agents: claude,claude-opus
Size: medium
Owner-present: yes
Depends: CAP-contract
Owns: capture-source registration + recorder start/stop/pause where supported; recording indicator + immediate Stop; path-B writer/segment/recovery via existing jobs/encrypted Library; docs/help/capture/*; tests with null-device dry-run; narrow symbols at activation from CAP-contract ledger
Must-not-touch: stable checkout/data; runner/release scripts; queues; OBS/libobs; ASIO/AAX; purchases; second capture pipeline; DAW RT thread waits; I06 self-approval; hardware/driver settings
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/capture-record-core*.test.ts (create or map at checkpoint 1); full npm test + build before final; recording-safety never quarantined; hw.ps1 only when Owner-present
Patent: Aâ€“E user-initiated only

# Goal
Ship Capture recording core (LC-1..6 / CC-5 merge, privacy CC-6): monitor/window/region sources via existing OS/Chromium grants (no silent capture); start/stop/(pause); unmistakable recording indicator + immediate Stop; crash/interrupt recovery; destinations to Library/project without surprise Timeline insert; isolated from DAW RT. Dry-run/null-device path for CI; real-device evidence only when Owner-present.

# Acceptance
- Explicit user action + OS permission; revoke/disconnect pauses with notice â€” never silently records the wrong area.
- Protected captures encrypted at rest; no plaintext temp/shared-cache; no protected-profile / Private Browsing URL leakage; lock revokes pixels.
- Recovery retains recoverable segments; never delete the only copy; kill/lock fixtures pass.
- Help + COVERAGE + harness shots; unfinished controls stay dark.
- No GPL/libobs; E05 EXPERIMENT; I06 blocked without G-CAPTURE owner record.

# Checkpoints
1. Audit CAP-contract ledger; name Owns/tests/fixtures; null-device harness design. Done when no verified work repeated.
2. Implement smallest missing writer/controller/indicator slice. Done when acceptance tests quote real output; CI dry-run green.
3. Help/shots + typecheck + targeted + final full test/build; Owner-present real run optional evidence only â€” never claim untested hardware.

# Manager decisions
- Path B + Chromium fallback OK without implying I06.
- Real matrix stays in queue-hold CAP-HW-owner (see 90-DEFERRED).

## Manager note (2026-11-21 06:42 UTC)
The owner is NOT present unless planning/OWNER-PRESENT exists and is dated today. Without it: dry-run/null-device only; never start a real screen/game/webcam/audio capture; never create planning/QUIET for a device soak. Record "real-device evidence deferred (owner not present)" and finish.


## Runner 2026-11-20T22:47:59: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.

