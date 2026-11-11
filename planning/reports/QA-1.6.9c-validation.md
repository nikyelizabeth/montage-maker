# QA-1.6.9c validation — 2026-11-11

Agent: codex
Result: partial

Journey status: no product changes. Restore and injected-crash journeys passed; native device discovery failed; UI journeys untested in this run. Owner-reported Browser real-click failure remains with lane B.

Validated HEAD: e070acd3644d4253325a18e9ac2a862605e6274f. Dependency 3497c is complete at 3e55cdf1 (report and CODEX-LOG completion verified). Touched modules: planning reports/task/log/queue only. Acceptance: all assigned QA commands pass, health passes and UI blocking is zero. Acceptance NOT met.

| Command | Actual output / result |
|---|---|
| npm run typecheck | exit 0; `tsc --noEmit` |
| npm test | `tests 3874`, `pass 3871`, `fail 0`, `skipped 3`; exit 0 |
| npm run build | exit 0; `built in 1.78s` |
| npm run build:native | exit 0; existing native targets built successfully |
| powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 test-native | exit 1; `tests 86`, `pass 84`, `fail 1`, `skipped 1` |
| npm run audit:release | exit 0; `OK: none in dist/win-unpacked (or no dist built)`; vulnerabilities `{"info":0,"low":0,"moderate":0,"high":0,"critical":0,"total":0}` |
| npm run drill:restore | exit 0; `tests 2`, `pass 2`, `fail 0` |
| npm run drill:crash | exit 0; `175 cases, 168 crashes injected, 0 failures, 21s` |
| npm run bench:budgets | exit 0; `25 metrics, 5 unmeasured, 0 failing`; many metrics also print `missing`, so this is not performance clearance |
| npm run health:check | exit 1; failures quoted below |
| npm run qa:ui -- --matrix=pr --shards=1 | started 12:44:15 -08:00, cancelled while waiting for lane B hardware lock; no completed matrix, no pass claimed |
| node planning/app/wait-qa-ui.mjs 2026-11-11T12:44:15.6937695-08:00 | started, cancelled with waiting UI run; no finished result |

Health output:
```text
Health check vs baseline: 7 cycles (baseline 7), 2 boundary violations (baseline 2), 55 high-complexity functions (baseline 54), duplication 0.46% (baseline 0.46%).
FAIL NEW high-complexity function: src/renderer/src/components/PreferencesDialog.tsx::PreferencesDialog#1 = 66 (threshold 40)
FAIL Complexity grew in already-high function: src/renderer/src/components/music/AudioDeviceSetup.tsx::AudioDeviceSetup#1 62 -> 64
Health check FAILED: 2 new serious regression(s).
```

Native failure (full transcript: QA-1.6.9c-native.txt):
```text
test at test\native\audioServiceNative.test.ts:64:1
native service: backends, devices, open 44.1/48 kHz x 256/512, tone, latency, unplug simulation
AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:
  assert.ok(l.ok)
at TestContext.<anonymous> (file:///C:/Users/nickh/Projects/montage-maker-dev/test/native/audioServiceNative.test.ts:77:12)
actual: false
expected: true
```

UI output:
```text
hw-lock: waiting for lane B (check planning/app/checks/browser-real-clicks.mjs)
```

Codex decision: do not alter health baselines or device assertions. The current integration has new health failures, a native failure and an owner-reported Browser blocker under active lane B repair. Cancel the UI lock waiter and schedule a fresh integrated gate after repairs. All started command sessions were reaped before stopping; lane B's processes/lock were preserved. No baseline updates, quarantines or product edits.

Independent qa-engineer review: **Fix blockers first**. Capture the actual WASAPI reply and diagnose under the hardware lock; a passing retry alone does not resolve the failure. Fix health or obtain explicit manager acceptance. Browser real-input proof and completed UI blocking zero remain required. Accepted in follow-ups 3497db and 3497dc.

Open release blockers: both health regressions, native device discovery failure, incomplete UI gate and owner Browser click defect. No release readiness claimed.

Untested carried forward: nightly all-theme matrix; Scarlett Solo 3rd gen real-device soak; five unmeasured budget metrics plus missing metrics; skipped JS/native tests; UI non-blocking rows and five untested rows from QA-1.6.9b are not cleared by this session. No screenshots produced. No test failed then passed on rerun; FLAKY register unchanged. Native recurrence remains unresolved.

Follow-ups: planning/queue/3497db-FIX-QA-1.6.9c-health-native.md and planning/queue/3497dc-QA-1.6.9d.md. Original task preserved in planning/roadmap/tasks/QA-1.6.9c-original.md. Pre-existing dirty task/report/log paths will not be committed; this supplemental report and new evidence are committed separately. Entry dirty paths are in the existing QA-1.6.9c.md report; QA-1.6.9c-entry-dirty.txt captures the tracked dirty inventory before report updates.
