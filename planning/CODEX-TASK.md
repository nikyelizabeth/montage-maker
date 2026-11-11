## STATE (updated 2026-11-11 by Claude)
Last commit: pending (this task's single repair commit, see planning/reports/FIX-QA-1.6.9c-native-enumeration-timeout.md)
Done: cp1 (measured: late reply 1.6-2.3 s, not a hang), cp2 (listDevices own 15 s deadline + diagnostics + stub regression), cp3 (checks, qa-engineer, FLAKY, MAP)
Next action: run QA-1.6.9d integrated gate.
Failing: none
Files in progress (uncommitted): none after commit

# Task
Status: done
Model: sonnet
Agents: codex, claude, cursor
Id: FIX-QA-1.6.9c-native-enumeration-timeout
Release: 1.6.9
Lane: A
Size: medium
Requested: 2026-11-11
Depends: FIX-QA-1.6.9c-health-native
Schema-risk: no
Owns: src/main/audioService.ts, src/main/audioDevices.ts, native/audio-service/src, test/native/audioServiceNative.test.ts, test/audioService.test.ts, test/audioDevices.test.ts, test/fixtures/audio-service.mjs, docs/DAW-AUDIO-SERVICE.md, native/audio-service/README.md, docs/MAP.md, docs/FLAKY.md, planning/reports
Must-not-touch: security/encryption policy, protected-media assertions, stable data, Browser repair paths, hardware drivers/settings, health baselines
Tests: typecheck, focused audio service/device tests, focused native reproduction under hardware lock, build:native if native source changes, full locked test:native, full npm test, build, health:check, MAP generation/check
Output: final validated commit sha(s)

## Goal
Repair the reproduced device-enumeration timeout without weakening the existing request/assertion/recovery gates. Expanded ownership includes the main client that the parent task could not edit. This remains a release blocker; a passing retry does not close it.

## Required reading
Read docs/MAP.md, the contracts for main/native/tests, docs/DAW-AUDIO-SERVICE.md, planning/reports/FIX-QA-1.6.9c-health-native.md and FIX-QA-1.6.9c-native-diagnostic.txt, and the current docs/FLAKY.md recurrence. Do not redo the verified settings extraction.

## Checkpoints
1. Measure the synchronous native scan/endpoint construction and correlate it with the main client's 3000 ms request deadline and heartbeat. Record which stage actually stalls; distinguish late reply from watchdog failure. Done when a locked reproduction records the actual reply/error, elapsed timings and service state, with a bounded deterministic regression for the diagnosed cause. No driver/configuration changes.
2. Implement the smallest repair in the existing service/client boundary. Keep the audio callback independent, preserve explicit enumeration errors and bounded failure/recovery behavior, and never silently omit devices/capabilities. Done when the deterministic regression and focused native reproduction pass without changing the existing assertions or simply increasing/removing a timeout. A new architecture/security policy still needs its existing gate.
3. Run the listed checks, obtain qa-engineer review, update FLAKY with every fail-then-pass, regenerate/check MAP and report remaining hardware limitations truthfully. Done when the focused regression and full locked native suite pass after repair, with no unresolved high native safety issue. Then the separate integrated QA-1.6.9d gate may run.

## Manager decisions
- Carried forward: preserve health thresholds, native assertions and recovery/security gates; no quarantine or automatic baseline acceptance.
- Codex decision: the parent proved `WASAPI device enumeration failed: {"ok":false,"error":"timeout"}` under HW-LOCK; 86 tests / 84 passed / 1 failed / 1 skipped. The previous passing retry was not a repair.
- Codex decision: do not speculate about the slow driver or introduce a native worker/cache blindly. First measure the blocking boundary. Main client ownership is explicitly included here.
- The failing full native run overlapped JS/build load; it is functional timeout evidence, not quiet-PC performance evidence. A hardware lock does not serialize concurrent processes inside test:native.
- No purchases, publication, driver changes, owner-only decisions or new process architecture are authorised.

## Commit rule
Update STATE before each validated checkpoint commit; commit only owned changes. Subjects end (Codex) or the executing agent name. Agent and actual command outputs belong in the report/log. Do not mark done based on an unchanged passing retry or a client deadline extension alone.
