# QA-1.6.9b (release 1.6.9)

Agent: Claude
Date: 2026-11-11
Result: partial (one gate failing: `npm run health:check`, 22 new serious regressions; no critical/high product defect found)

Depends 3497a/3497b are done (qa:ui baseline + source-blocker fixes, commits bf4ea3ee ... e02e026b).

## Command results (real output, this session)
| Command | Result |
|---|---|
| `npm run typecheck` | clean (tsc --noEmit, no output) |
| `npm test` | tests 3872, pass 3869, fail 0, skipped 3 |
| `npm run build` | built OK (`built in 886ms`) |
| `npm run test:native` | tests 86, pass 85, fail 0, skipped 1 |
| `npm run audit:release` | OK: no npm ffmpeg binaries in packaged tree; `{"info":0,"low":0,"moderate":0,"high":0,"critical":0,"total":0}` |
| `npm run drill:restore` | tests 2, pass 2, fail 0 |
| `npm run drill:crash` | 175 cases, 168 crashes injected, 0 failures |
| `npm run bench:budgets` | 25 metrics, 5 unmeasured, 0 failing |
| `npm run qa:ui` (pr matrix, full) | planning/reports/qa-ui-1.6.8.md: PASS (no critical/high failure); Checks 730, pass 721, fail 4, untested 5, blocking 0 |
| `npm run health:check` | **FAILED: 22 new serious regression(s)** (see below) |

The 88 blocking qa:ui rows from QA-1.6.9 are resolved: blocking is now 0 (4 non-blocking fails and 5 untested are listed in the qa:ui report). No baseline was refreshed in this task.

## health:check (failing gate)
Vs baseline: 7 cycles (baseline 7), 2 boundary violations (baseline 2), 54 high-complexity functions (baseline 48), duplication 0.46% (baseline 0.38%).
Failures: 1 "NEW dependency cycle" listing the src/shared graph (ai.ts ... workspacePreset.ts), 10 NEW high-complexity functions (AudioDeviceSetup 62, interchangeTimeline 58, InspectorShell 55, imageHeaderSize 43, renderJobBatches 40, security.ts anonymous#22 40, handleTimelinePointerDown 40, ...), and growth in already-high functions (App 179->230, browser.ts act 191->206, MediaPlayer 133->198, LibraryView Browser 94->113, ExportSetup 82->103, validateEngineRequest 86->95, render.ts renderBatch 60->76 and describeBatch 60->74, TimelineView 71->74, BrowserView 62->65, priorStages 57->60, chooseMenu 47->58, music model run 50->51, estimateSnapshot 41->45).
Codex/Claude decision: I did NOT run `scripts/health/check.mjs --update` (it would weaken a gate; baseline acceptance needs a manager review). Queued 3497c (review each regression, fix or accept with reason) and 3497d (QA-1.6.9c rerun). PREP-1.6.9 stays blocked until QA is `done`.

## Open critical/high
None found in functional checks. The health:check gate failure blocks `done` per the QA gate rule.

## Untested (carried forward from QA-1.6.9)
- `npm run build:native` was not re-run (test:native used the existing build and passed): untested.
- Nightly matrix (`--matrix=nightly`): NOT run.
- 5 bench:budgets metrics unmeasured (startup, idle RAM/VRAM/CPU, preview fps, installer size, etc.): untested.
- Hardware (Scarlett Solo 3rd gen soak, real devices): untested.
- The 4 non-blocking qa:ui fails and 5 untested rows: see planning/reports/qa-ui-1.6.8.md.

## FLAKY
No test failed then passed on rerun this session; docs/FLAKY.md unchanged.

## Notes
Working tree was not clean on entry (many pre-existing modified planning/ files and screenshots); none were committed by this task except the files listed in the commit.
