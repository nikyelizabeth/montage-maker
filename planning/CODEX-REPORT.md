# FIX-QA-1.6.9c-health-native

Agent: codex
Result: partial

Journey status: settings behavior is preserved by bounded extraction; native device enumeration is still an unresolved QA blocker. No new hardware, Browser, recording or UI journey is cleared.

## Changes and acceptance

UI module: extracted SettingsNavItems and shared section visibility in PreferencesDialog; extracted deviceStatusText in AudioDeviceSetup. Thresholds and baseline are unchanged. PreferencesDialog is below the complexity-40 threshold; AudioDeviceSetup falls from 64 to 60 (baseline 62). Checkpoint 1 is complete.

Test module: the existing `assert.ok(l.ok)` now includes the actual enumeration result in its failure message. No assertion, timeout, skip, native implementation or client behavior was changed. Checkpoint 2 captured the real error but did NOT repair it. Checkpoint 3 checks/review are recorded; acceptance requiring a green native gate is NOT met.

Source checkpoint: `252a697e` ? fix: extract settings visibility and device status logic (Codex).

## Actual validation

| Command | Actual output |
|---|---|
| npm run typecheck | exit 0; `tsc --noEmit` |
| node --import ./test/ts-hooks.mjs --test test/settingsSections.test.ts test/audioDevices.test.ts | `tests 23`, `pass 23`, `fail 0`, `skipped 0` |
| npm test (final source) | exit 0; `tests 3874`, `pass 3871`, `fail 0`, `skipped 3`, `duration_ms 83524.6766` |
| npm run build (final source) | exit 0; `built in 893ms` for renderer; existing ineffective dynamic-import warnings |
| npm run health:check | exit 0; `54 high-complexity functions (baseline 54)`; `Health check OK: no new serious regression (historical debt is reported only).` |
| npm run health:metrics -- --out planning/reports/FIX-QA-1.6.9c-metrics.json | exit 0; `1656 source files, 25058 functions (54 >= complexity 40)`; AudioDeviceSetup = 60; PreferencesDialog absent from high-complexity list |
| npm run docs:map; npm run docs:map:check | exit 0; `Generated docs/MAP.md (1719 inventoried files).`; `docs/MAP.md is current.` |
| first locked native run | exit 0; `tests 86`, `pass 85`, `fail 0`, `skipped 1`; not a repair |
| powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 test-native (diagnostic full run) | exit 1; `tests 86`, `pass 84`, `fail 1`, `skipped 1` |

The first native invocation appended `--test-name-pattern=backends` through the existing wrapper; the option came after the file list and did not filter the suite. Its output ran all 86 tests. No focused-only native pass is claimed. The second invocation used the unmodified full command and captured this failure:

```text
test at test\native\audioServiceNative.test.ts:64:1
native service: backends, devices, open 44.1/48 kHz x 256/512, tone, latency, unplug simulation (3752.2784ms)
AssertionError [ERR_ASSERTION]: WASAPI device enumeration failed: {"ok":false,"error":"timeout"}
at TestContext.<anonymous> (.../test/native/audioServiceNative.test.ts:77:12)
actual: false
expected: true
```

Evidence: FIX-QA-1.6.9c-native-diagnostic.txt, FIX-QA-1.6.9c-js.txt, FIX-QA-1.6.9c-build.txt, FIX-QA-1.6.9c-health.txt, FIX-QA-1.6.9c-metrics.json. Full JS validation was repeated after the final source extraction; no source changed afterward. No native source changed, so no new native build was necessary.

## Native diagnosis and bounded follow-up

The actual controller result is now `timeout`, rather than an unknown `ok:false`. AudioService defaults to a 3000 ms request deadline. Native Main.cpp describeBackendDevices synchronously scans and constructs/probes each endpoint (up to 32 per direction); JUCE's WASAPI createDevice calls initialise, which creates/probes the device. These facts establish the timed-out boundary, but do not establish which driver operation stalled or whether heartbeat pressure contributes. The locked failure overlapped JS/build load; this is functional timeout evidence, not quiet-PC performance evidence. Native tests also run multiple service processes internally. No contention or driver root cause is asserted.

Codex decision: preserve all assertions and budgets, commit the verified health fix and diagnostic evidence, and expand the next task's ownership to the main audio client. The parent's Owns excludes src/main/audioService.ts and src/main/audioDevices.ts; a blind native concurrency/cache change or timeout extension would be unjustified. Remaining work is explicitly queued in `planning/queue/3497dbb-FIX-QA-1.6.9c-native-enumeration-timeout.md`, before 3497dc integrated QA. Original text preserved in `planning/roadmap/tasks/FIX-QA-1.6.9c-health-native-original.md`.

## Independent qa-engineer review

**Settings checkpoint: Ready to commit.** The extraction preserves section visibility, navigation callbacks, DOM controls and status wording. The native assertion remains equally strict.

**Overall task/release: Fix blockers first.** Measure enumeration timing and distinguish timeout from watchdog/service failure; add a deterministic regression for the diagnosed cause; preserve bounded waits and failure handling; pass focused reproduction and the full locked native suite after repair. A passing retry or client deadline change alone does not establish a safe repair. Accepted: all findings. No high native issue waived.

The requested Sonnet reviewer model is not exposed in this runtime; independent qa_engineer used the available inherited model. No claim of Sonnet review is made.

## Limits and checkout hygiene

No new visible feature, changed layout, help content or journey stage: no new tutorial/fidelity review or screenshots required for these behavior-preserving extractions. App-harness/screenshots were not run and no visual/hardware clearance is inferred. Native real-device open/tone branches are not cleared merely by suite totals (the first passing run refused the Odyssey output opens). Existing native ASIO skip and sandbox limitations remain. No Scarlett measurement, driver/device change, publication or stable data access.

Fail/pass/fail recurrence is recorded in docs/FLAKY.md. No quarantine or baseline acceptance. Entry dirty paths are listed in FIX-QA-1.6.9c-entry-dirty.txt and excluded from commits; CODEX-TASK and CODEX-LOG were already dirty on entry, so their required updates remain local. Only task-owned source/docs and new reports/queue/original are committed. All commands started here completed before stopping.
