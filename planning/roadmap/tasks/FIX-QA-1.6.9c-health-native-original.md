# Task
Status: ready
Model: sonnet
Id: FIX-QA-1.6.9c-health-native
Release: 1.6.9
Lane: A
Size: medium
Depends: FIX-UX-settings-hardware-setup-review
Owns: src/renderer/src/components/PreferencesDialog.tsx, src/renderer/src/components/music/AudioDeviceSetup.tsx, native/audio-service/src, test/native/audioServiceNative.test.ts, scripts/health/baseline.json, planning/reports, planning/CODEX-TASK.md, planning/CODEX-LOG.md, docs/MAP.md, docs/FLAKY.md
Must-not-touch: security/encryption policy, protected-media assertions, stable data, Browser repair paths
Tests: typecheck, focused settings tests, native device test via hardware lock, full npm test, build, test:native, health:check, MAP check

## Checkpoints
1. Read planning/reports/QA-1.6.9c-validation.md and module contracts. Diagnose PreferencesDialog complexity 66 and AudioDeviceSetup 62 -> 64. Done when bounded extraction passes focused checks and health, or explicit manager acceptance with per-item reasons is recorded; never silently update baseline.
2. Capture the actual failing WASAPI device reply at audioServiceNative.test.ts:77 under the hardware lock; diagnose and repair the root cause without weakening assertions. Done when focused reproduction and full test:native pass with the cause documented. An unchanged passing retry alone is insufficient. Record any fail-then-pass in docs/FLAKY.md.
3. Run required checks and map generation/check, obtain qa-engineer review at completion, update STATE before each validated checkpoint commit. Done when report includes actual outputs and no unresolved high native safety issue.

## Manager decisions
Codex decisions carried forward: preserve thresholds/assertions, no automatic baseline acceptance, no quarantine; native failure remains unresolved despite historical occurrences. New architecture/security policy requires its existing gate. Commit subjects end (Codex) or executing agent name. Separate integrated QA follows as 3497dc.

## Manager 2026-11-11 12:52
- Health: same decision as 3497c — do not refactor PreferencesDialog/AudioDeviceSetup now (owner speed rule; lane B is still changing PreferencesDialog for 3481a15a). Accept both into the health baseline with a reason and queue them into the existing 3599y complexity follow-ups.
- Native: the failing device-discovery test may be caused by the owner's Scarlett Solo now being plugged in (with a loopback cable R out -> In 2) — if so, fix the test/discovery to handle a real extra device correctly (that is a real-world case), do not unplug or change hardware.
- Then re-queue QA-1.6.9c (planning/queue-hold/QA-1.6.9c-waiting.md -> planning/queue/3497d2-QA-1.6.9c.md is done by the manager).
