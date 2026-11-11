# QA-1.6.9d
Agent: claude
Result: partial (release blocked; PREP-1.6.9 must not run)
Commit tested: 1e79254f (no product changes this session)

## Journey status
Restore and injected-crash journeys pass. Native WASAPI discovery now passes (QA-1.6.9c failure repaired in 6ab43649). Browser header/menu real-mouse journey FAILS (owner-reported defect still reproduces on this PC). Nightly all-theme UI gate FAILS. Not run: Scarlett Solo 3rd gen real-device soak, MM_ASIO_OPEN, MM_REAL_PLUGIN_TESTS.

## Results (real output)
| Command | Result |
|---|---|
| typecheck | clean |
| npm test | tests 3877, pass 3874, fail 0, skipped 3 |
| build, build:native | ok |
| test:native (hw.ps1) | tests 88, pass 86, fail 0, skipped 2 (real ASIO open, real plugin scan are opt-in). WASAPI enumeration 1.6-2.3 s per call; 3/3 ok under full CPU load. Info: ASIO matrix "ASIO4ALL v2 CRASHED the host (access violation 0xC0000005)" inside asio-probe; test still passes |
| audit:release | OK, 0 vulnerabilities |
| drill:restore | 2/2 pass |
| drill:crash | 175 cases, 168 crashes injected, 0 failures |
| health:check | OK, 54 high-complexity = baseline, no new regression |
| bench:budgets | 25 metrics, 5 unmeasured, 0 failing (many "missing": audioSoak, export, startup, idle, installer) |
| qa:ui pr | 731 checks, 723 pass, 3 fail, 5 untested, blocking 1 |
| qa:ui nightly | 2873 checks, 2361 pass, 507 fail, 5 untested, blocking 460 |

qa:ui pr failures: high `browser real OS clicks` (driver); medium `music-mirage-1366x768@150` and `music-light-1366x768@150` 0.36% > 0.2% (region x18-365 y131-1114). Untested: login, live, capture, image, documents (not present in this build).

Browser real clicks (run alone via hw.ps1): every File/Edit/View/Media/AI/Tools/Window/Help menu, page pill and account menu stays expanded=false after the OS click; All bookmarks target count does not grow. Clicks logged `class=Chrome_RenderWidgetHostHWND hwndTitle=Montage Mirage Dev` at screenX 3746 (window on a wide secondary display, dpr 1). The click reaches the app window, so this looks like a product problem, not just a coordinate miss; qa-engineer cannot tell without a re-run.

Nightly: 459 blocking visual rows (studio 71, hardware 74, gray/pink/light/hc/mirage 314), diffs 3-73% at 1366x768@100 and larger, plus the browser clicks failure. Baselines untouched (git status clean in test/ui/baselines). Whether they are stale baselines or real regressions is unclassified.

## Independent review (qa-engineer, sonnet)
Verdict: partial / fix blockers first. Recommendations accepted: diagnose browser clicks with per-monitor DPI + WindowFromPoint assertion, product fix only if proven; triage nightly rows by diffing one row each of settings, player, convert, split; no bulk baseline refresh; re-run the two 1366@150 music rows; track ASIO4ALL host crash; manual real-mouse check.

## Open critical/high
- HIGH: Browser real-mouse clicks do nothing (pr + nightly).
- HIGH (nightly gate, binding): 459 visual rows unclassified.
Medium: 2 music @150 diffs. Untested: Scarlett Solo 3rd gen soak, 5 unmeasured budget metrics, missing budgets, skipped tests, 5 untested UI stages. FLAKY register unchanged (no test failed then passed).

## Follow-ups queued
- 3498a-FIX-QA-1.6.9d-browser-clicks-nightly-triage.md
- 3498a1-QA-1.6.9e.md (fresh QA before PREP)

## Deviations
Prior pr report planning/reports/qa-ui-1.6.8.md was overwritten by the nightly run (figures above are from the pr output).
