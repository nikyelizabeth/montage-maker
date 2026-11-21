# QA-1.6.21

Agent: Claude
Result: partial

## Journey status
No journey run was required beyond the qa:ui pr matrix, which exercises the Effects, Layers and Inspector pages. All of it passed (see qa:ui). No journey regressed.

## Results
| Check | Result |
|---|---|
| `npm run typecheck` | clean (tsc --noEmit, no output) |
| `npm test` | tests 6482, pass 6471, fail 0, cancelled 0, skipped 11 |
| `npm run build` | built (main, preload, renderer) |
| `npm run health:check` | FAILED: 6 new serious regressions (below) |
| `npm run qa:ui` (pr matrix) | PASS: checks 731, pass 726, fail 0, untested 5, blocking 0 (planning/reports/qa-ui-1.6.20.md) |
| Lensfun in package | none: no match in package.json or electron-builder config; no lensfun file under vendor/ or out/ |
| build:native / test:native | not run: no native/audio-service source touched by the 1.6.21 scope |

## health:check output (verbatim)
```
Health check vs baseline: 11 cycles (baseline 11), 2 boundary violations (baseline 2), 56 high-complexity functions (baseline 56), duplication 0.92% (baseline 0.77%).
FAIL NEW dependency cycle: src/shared/background.ts, ... (31 files in src/shared)
FAIL Complexity grew in already-high function: src/renderer/src/components/LayersPanel.tsx::LayerInspector#1 68 -> 71
FAIL Complexity grew in already-high function: src/main/overlays.ts::layerInput#1 41 -> 60
FAIL NEW high-complexity function: src/renderer/src/preview/engine.ts::paintShot#1 = 54 (threshold 40)
FAIL NEW high-complexity function: src/renderer/src/preview/engine.ts::drawLayers#1 = 48 (threshold 40)
FAIL NEW high-complexity function: src/renderer/src/components/colour/ColourMatchEditor.tsx::runMatch#1 = 41 (threshold 40)
Health check FAILED: 6 new serious regression(s).
```

## Findings
- HIGH (gate): health:check has 6 new serious regressions. They are not in the 1.6.21 scope: `git log` on src/main/overlays.ts shows they arrive with the 1.6.22 LAY-blend, LAY-luma-key, LAY-masks and LAY-adjustment merges already on develop (ef2b33088). The CURRENT-RULES QA gate requires health:check to pass, so this is open.
- No test failed, so nothing was added to docs/FLAKY.md. docs/FLAKY.md and docs/HEALTH.md were already modified in the working tree before this session; I did not touch or commit them.
- Not run: hardware checks, and journeys beyond qa:ui (nothing in the scope needed them).

## Follow-ups
- planning/queue/0800z2-FIX-QA-1.6.21-health.md (sorts before prep-1.6.21 and R-release-1.6.21): refactor, with no baseline update.
- Re-run QA-1.6.21 health:check after that task; prep-1.6.21 should not run until health passes.

## Deviations
- planning/CODEX-TASK.md had no STATE block, so I did not update one. I set Status to partial.
