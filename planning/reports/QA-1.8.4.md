# QA-1.8.4 report

Agent: claude
Result: done (no critical/high open)
Date: 2026-11-22

## Dependencies
REVIEW-1.8.4 done (68708d7aa, 0 critical/high). FIX-REVIEW-1.8.4-ml was never written (REVIEW found no high findings), so nothing to wait on.

## Re-verification after FIX-REVIEW-1.8.4-ml (1b29a6148), 2026-11-22
Depends note above is superseded: FIX-REVIEW-1.8.4-ml landed as 1b29a6148 (branch.* held from automation, runtime save path proven, cleanBranches keeps overflow/invalid entries; its own full `npm test` 7234 pass 0 fail). REVIEW M1 and L1 are closed by it; L2 addressed (runtime save path proven).
Re-run this session: `npm run typecheck` clean; branch/merge/UI/glTF tests 29 pass 0 fail; `npm run health:check` OK (11 cycles, 2 boundary violations, 50 high-complexity vs baseline 56). No critical/high open. Result: done.

## Commands (real output)
| Command | Result |
|---|---|
| `npm run typecheck` | clean (tsc --noEmit, no output), re-run after the fix commit: clean |
| `npm test` (full) | tests 7231, pass 7219, fail 0, skipped 12 (duration 140.8 s) |
| `npm run build` | built OK (only the existing INEFFECTIVE_DYNAMIC_IMPORT warning for LiveWorkspace) |
| `npm run health:check` (first run) | **FAIL**: 2 new high-complexity functions: `src/shared/branches/merge.ts::applyMerge` = 44, `src/shared/scene3d/import/gltf.ts::parseGltf` = 40 (threshold 40) |
| `npm run health:check` (after fix) | OK: no new serious regression (50 high-complexity functions, baseline 56; 11 cycles; 2 boundary violations, unchanged) |
| `npm run audit:release` | OK: no high/critical production advisories (npm audit --omit=dev: 1 low, katex, already recorded and deferred to 5225) |
| `npm run bench:budgets` | 25 metrics, 5 unmeasured, 0 warning, 0 failing (warn-only profile) |
| `node --import ./test/ts-hooks.mjs --test test/branches.test.ts test/branchesMerge.test.ts test/branchesUi.test.ts test/scene3d-import.test.ts` (after fix) | 29 pass, 0 fail |
| `build:native` / `test:native` | not run: 1.8.4 touches no native/audio code |
| harness `var-ui-manager.mjs` | all PASS (17 checks) |
| harness `var-ui-conflict.mjs` | all PASS (17 checks) |
| harness `branch-ui.mjs` | all PASS (27 checks) |
| `npm run qa:ui` (PR matrix) | PASS, no critical/high: 731 checks, 720 pass, 6 fail, 5 untested, 0 blocking (planning/reports/qa-ui-1.8.3.md) |

## Fix made in scope (health gate)
Pure extraction refactors, behaviour unchanged:
- `merge.ts`: selection/conflict-resolution/dependency pass of `applyMerge` moved into `effectiveItems()`.
- `gltf.ts`: input decoding and size limits of `parseGltf` moved into `readContainer()`.
Verified by typecheck, the 29 targeted tests and the full suite (the full suite ran before the refactor; the targeted branch/glTF tests cover the changed code after it).

## Acceptance
- Variation create/export/switch/conflict journey: harness var-ui-manager + var-ui-conflict pass (create, override, resolver preview length, master untouched, delete, conflict take master / keep mine / undo).
- Branch create/compare/merge/delete: branch-ui passes (merge applies the chosen side of a conflict, history lists create/switch/merge).
- Old projects without variations/branches: `branches.test.ts` "an untouched project never grows the key" passes.
- Kill/lock mid-switch and injected failure mid-merge: `branches.test.ts` (file byte-identical and loadable) and `branchesMerge.test.ts` (rollback: file and project unchanged) pass.
- J1 stage 7: not exercised end to end here (journey tutorial omitted by VAR-help-tutorials because the journey is incomplete). Gap, severity low (documented, no data risk).
- Export through the full export pipeline for a variation: covered by the above checks and unit tests only; no separate rendered-export run in this QA. Gap, severity low.

## Findings carried over / not critical
- REVIEW-1.8.4 items M1 (branch.* not in HELD_ID), L1 (overflow branches dropped on load), L2 (main-side persistence has no runtime callers) remain open; none critical/high. L2 should be looked at before release.
- qa:ui: 6 medium visual diffs on Video studio at 1366x768 (mirage/light/hc at 100% and 150%; 0.27-0.32% vs 0.2% limit, small regions near x430-607/y315-339 and x641-905/y467-502). Not blocking per policy; nightly matrix is tracked, not a gate. Not baseline-refreshed.
- Flaky: none observed (no test failed then passed); docs/FLAKY.md unchanged.
- Hardware/audio soak: untested, does not hide critical/high risk for this release.
- Pre-existing dirty files in the tree (docs/HEALTH.md, planning/*, untracked docs/journeys/results/*) were not mine and were not committed.
