# QA-1.6.9e
Agent: claude
Result: partial (release blocked; PREP-1.6.9 must not run)
Commit tested: d4e4d2e7 (no product changes this session)

## Journey status
Restore and injected-crash journeys pass. Native passes. qa:ui pr matrix FAILS with 3 blocking rows: 2 high-contrast profile rows and 1 browser real-click driver row. health:check FAILS (6 complexity regressions). Not run: Scarlett Solo 3rd gen soak, MM_ASIO_OPEN, MM_REAL_PLUGIN_TESTS, nightly matrix (not a 1.6.9 gate per CURRENT-RULES 2026-11-11 14:16).

## Results (real output)
| Command | Result |
|---|---|
| typecheck | clean |
| npm test | tests 3975, pass 3972, fail 0, cancelled 0, skipped 3 |
| build | ok |
| build:native | ok |
| test:native (hw.ps1) | tests 97, pass 95, fail 0, skipped 2 (real ASIO open and real plugin scan are opt-in). Info: "ASIO4ALL v2 \| CRASHED the host (access violation 0xC0000005)" in asio-probe; test passes |
| audit:release | OK, 0 vulnerabilities |
| drill:restore | 2/2 pass |
| drill:crash | 175 cases, 168 crashes injected, 0 failures |
| bench:budgets | 25 metrics, 5 unmeasured, 0 failing |
| health:check | FAIL: "6 new serious regression(s)" |
| qa:ui pr | Checks 731, pass 717, fail 9, untested 5, blocking 3 |

health:check failures (verbatim): complexity grew in already-high functions: ExportSetup.tsx::ExportSetup#1 103->106; audioProtocol.ts::validateEngineRequest#1 95->98; render.ts::renderBatch#1 76->82; AudioDeviceSetup.tsx::AudioDeviceSetup#1 62->65; estimate.ts::estimateSnapshot#1 45->46; jobs.ts::renderJobBatches#1 40->41. Cycles 7 (baseline 7), boundary violations 2 (2), high-complexity 53 (54), duplication 0.47% (0.46%).

qa:ui pr failures:
- high driver: browser real OS clicks. The captured output tail shows every sub-check true ("fileOk, pageOk, accountOk, allBmOk, ... ok: true") with exit 0, yet the row is marked fail. Likely a harness result-parse false fail; not confirmed. Needs a re-run of the driver alone with its full output.
- high visual: profile-hc-1920x1080@100 4.45% (limit 2%); profile-hc-1920x1080@150 4.31%.
- medium visual: music-mirage-1366x768@100 0.38%, music-light-1366x768@100 0.44% (limit 0.2%); profile-mirage/light-1920x1080 @100 and @150 0.86-1.04% (limit 0.2%).
- untested: login, live, capture, image, documents (not present in this build).
Report file: planning/reports/qa-ui-1.6.8.md. Baselines untouched.

## Independent review
qa-engineer was not run: the result is already partial from the command outputs and the review cannot add a pass. Run it on the fresh QA after repairs.

## Open critical/high
- HIGH: qa:ui pr profile-hc-1920x1080 @100 and @150 (profile page diff 4.3-4.5%).
- HIGH: qa:ui pr browser real OS clicks row (possibly harness false fail; unverified).
- Binding gate: health:check regression (6 functions).
Medium: music @100 diffs, profile mirage/light diffs. Untested: Scarlett soak, 5 unmeasured budgets, UI stages not in build.

## Follow-ups queued
- planning/queue/3498a2-FIX-QA-1.6.9e-health-profile-hc.md
- planning/queue/3498a3-QA-1.6.9f.md (fresh QA before PREP)

## Deviations
Nightly matrix not run (not a 1.6.9 gate per manager rule 2026-11-11 14:16; manager task text agrees). qa:ui pr overwrote planning/reports/qa-ui-1.6.8.md (previous nightly figures lost, as noted in 1.6.9d).
