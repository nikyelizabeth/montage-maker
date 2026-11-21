# Task: 1.8.7 slice B - source-host scheduling debt re-audit (M87-debt-B)

Status: queued
Model: sonnet
Id: M87-debt-B
Release: 1.8.7
Lane: A
Size: small
Depends: M87-launcher-ui
Owns: native/audio-service/src/SourceHost.h, related test/, docs/DEBT.md, docs/FLAGS.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts plus the scheduling and source tests; npm run build:native; planning/hw.ps1 test-native; planning/hw.ps1 test-rt; npm run health:check; npm test and npm run build once before the last commit
Output: commit sha(s) or a justified no-op recorded in the report

Preservation: MT-1, MT-3. Binding acceptance: planning/roadmap/drafts/1.8.7/508029-debt-B.md lines 16-37 and 00-overview.md lines 31-41 and docs/DEBT.md D-007.

## Goal and acceptance
Re-audit source-host scheduling duplication and current FLAGS after the instrument and launcher work. Remove only evidenced duplicate code or flags whose retirement criteria are met. Preserve recovery and unknown-instrument compatibility. Done when the targeted scheduling and source tests and the health ratchet pass, or a justified no-op is recorded.

Journey: J1 (infrastructure); preserves every passing journey.

## Numbered checkpoints
1. Audit SourceHost.h duplication and docs/FLAGS.md entries against their retirement criteria. Done when each candidate has a file:line evidence line or is ruled out in the report.
2. Make only the evidenced change, or record the no-op. Done when the targeted tests pass with output quoted.
3. Health ratchet and native tests; commit `1.8.7 music: M87-debt-B ... (Claude)` or record the no-op. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Never remove a recovery reader or unknown-instrument fallback.
- No refactor for its own sake.
