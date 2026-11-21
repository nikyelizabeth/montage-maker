# QA-1.6.24 report

Agent: Claude
Result: partial (gate FAIL: health:check and qa:ui PR matrix; no Documents, encryption or recovery failure found)
Date: 2026-11-21

## Checks (real output)
| Check | Output | Verdict |
|---|---|---|
| `npm run typecheck` | `tsc --noEmit`, no errors | pass |
| `npm test` | `tests 6728 / pass 6716 / fail 0 / cancelled 0 / skipped 12` | pass |
| `npm run build` | electron-vite main/preload/renderer all `built` (KaTeX fonts bundled) | pass |
| `npm run audit:release` | `OK: no high/critical production advisories`; npm audit `low 1` (katex GHSA-238p-pmpm-9mq7, fix 0.19.1 outside `^0.16.47`, deferred to 5225, already in DEPENDENCIES) | pass |
| `npm run bench:budgets` | `25 metrics, 5 unmeasured, 0 warning, 0 failing` | pass (unmeasured = hardware/harness items, not Documents) |
| `npm run health:check` | `Health check FAILED: 2 new serious regression(s)`: `src/main/render.ts::prepareSegments#1 = 42 (threshold 40)`, `src/renderer/src/App.tsx::appShellPages#1 = 41 (threshold 40)`. Also cycles 11/11, boundary 2/2, duplication 0.89% (baseline 0.77%) | **FAIL** |
| `npm run qa:ui` (PR matrix, 731 checks) | `Result: FAIL (release blocked); pass 696, fail 30, untested 5, blocking 24`; report `planning/reports/qa-ui-1.6.23.md` | **FAIL** |

## Findings
- **H1 (high, gate) qa:ui visual baselines**: 24 blocking visual diffs, all on Home, Command Search dialog, Settings and Profile at 1366x768 (100% and 150%), Mirage/Light/HC (2.8% to 17.7% of pixels, limit 2%). 6 more medium 1920x1080 Home diffs (0.26 to 0.29%, limit 0.2%). None involve a Documents screen. Cause not investigated; baselines were NOT refreshed (rule: never refresh to make an unexplained diff pass).
- **H2 (medium-high, gate) health:check**: two new high-complexity functions. `git log` shows `render.ts` last changed by SEC-scratch-intermediates (1b54de6b5) and `App.tsx` by LIVE-scenes-sources-ui-finish (4ebf53b27), i.e. not by 1.6.24 Documents work. Baseline `scripts/health/baseline.json` was NOT updated (would weaken the gate).
- **Documents harness**: `qa:ui` lists `documents (untested: not present in this build)` (medium, no command/flag in the harness matrix). I did not run a separate Documents open/edit/recover/annotate harness; the evidence is the unit/integration tests (52/52 document tests in REVIEW-1.6.24, protected-PDF plaintext test and KaTeX trust test added by FIX-REVIEW-1.6.24-ml, all inside the 6716 passing). Documents UI therefore has no PR-matrix screenshot coverage: **untested**.
- Protected-document + recovery cases: green in the full suite (0 fail). Nothing quarantined.
- Flakes: none observed (0 failures, no rerun needed); `docs/FLAKY.md` unchanged.
- Patent checklist noted; no public publish.
- Working tree was already dirty on entry (planning/ files, benchmark/journey result JSONs); I committed only this report, the task status and the log line.

## Why not done
Rules: Result done only with no critical/high open and health:check must pass. Two gates failed, so PREP-1.6.24 must not proceed. Follow-up `planning/queue/1100z2b-FIX-QA-1.6.24-gates.md` (sorts before 1100z3) fixes both and re-runs QA.

## Manager: delete
none

## Deviations
None. No baselines updated, no tests quarantined.
