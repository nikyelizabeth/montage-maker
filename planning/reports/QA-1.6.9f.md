# QA-1.6.9f
Agent: claude
Result: partial (release blocked; PREP-1.6.9 must not run)
Commit tested: 8626e5f1 (no product changes this session)

## Journey status
Restore and injected-crash journeys pass. Native passes. health:check now passes. qa:ui pr did NOT give a clean result in two full runs: run 1 had 1 blocking row (browser real OS clicks), run 2 had 2 blocking rows (harness launch failures on port bind). The previous session's run (8626e5f1) was 731 checks, 0 blocking. No product change since, so the blocking rows look environmental, but that is not proven.

## Results (real output)
| Command | Result |
|---|---|
| typecheck | clean |
| npm test | tests 3975, pass 3972, fail 0, cancelled 0, skipped 3 |
| build | ok (electron-vite, main/preload/renderer built) |
| build:native | ok |
| test:native (hw.ps1) | tests 97, pass 95, fail 0, skipped 2 (real ASIO open, real plugin scan are opt-in). Info: "ASIO4ALL v2 \| CRASHED the host (access violation 0xC0000005)" in the ASIO matrix probe; test passes |
| audit:release | OK, 0 vulnerabilities |
| drill:restore | tests 2, pass 2, fail 0 |
| drill:crash | 175 cases, 168 crashes injected, 0 failures |
| bench:budgets | 25 metrics, 5 unmeasured, 0 failing |
| health:check | "Health check OK: no new serious regression" (7 cycles, 2 boundary violations, 53 high-complexity, duplication 0.47%) |
| qa:ui pr, run 1 (10:51Z) | Checks 731, pass 723, fail 3, untested 5, blocking 1 |
| qa:ui pr, run 2 (11:01Z) | Checks 376, pass 366, fail 5, untested 5, blocking 2 |

qa:ui run 1 blocking row: high driver "browser real OS clicks": fileOk true, pageOk false, accountOk false, allBmOk false (videoOk/videoPageOk/videoAccountOk true). Medium: music-light-1366x768@100 0.44%.
qa:ui run 2 blocking rows: high harness "launch 1920x1080@100" and "launch 1920x1080@150": "The app did not come up on port ... bind() returned an error: Only one usage of each socket address (0x2740)". Medium: combined-mirage-1366x768@100 0.45%, music-mirage/light-1366x768@150 0.36%. The run covered only 376 checks because the 1920 sizes never launched.
A standalone re-run of browser-real-clicks.mjs via hw.ps1 failed differently ("The base project did not open"; it lacks the env the harness sets, MM_TEST_WINDOW_MODE etc.), and a re-run with that env was refused by the unattended permission mode, so the driver row was not isolated.

Both failures look like contention with lane B/C (AGENT-LOCK-B and AGENT-LOCK-C exist; real OS clicks need the foreground window; port collisions imply another Electron/harness process). Unproven: no QUIET window was available (agents cannot remove planning/QUIET, so I did not create it).

## Independent review
qa-engineer not run: result is partial from command outputs; a review cannot add a pass.

## Open critical/high
- HIGH (unconfirmed, likely environmental): qa:ui pr is not reproducibly green: browser real OS clicks (run 1), 1920x1080 launch port collisions (run 2).
Medium: 1366x768 music/combined diffs 0.36-0.45% (limit 0.2%), vary between runs. Untested: login/live/capture/image/documents (not in build), Scarlett soak, 5 unmeasured budgets, nightly matrix (not a 1.6.9 gate).

## Follow-ups queued
- planning/queue/3498a3b-QA-1.6.9g.md: re-run qa:ui pr when lanes B and C are idle and no stray Electron processes; if the browser real-click row fails alone again, diagnose it.

## Deviations
All non-qa:ui checks match the QA-1.6.9e command set. qa:ui rewrote planning/reports/qa-ui-1.6.8.md (run 2 content).
