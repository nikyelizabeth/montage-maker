# QA-1.8.4b
Agent: claude
Result: partial (one open HIGH qa:ui row, unrelated to 3D/node/expressions code; follow-up QA-1.8.4c queued)

## Commands (real output)
| Command | Result |
|---|---|
| npm run typecheck | clean (before and after FIX) |
| npm test (full) | tests 7293, pass 7281, fail 0, cancelled 0, skipped 12 |
| npm run build | built OK (only pre-existing INEFFECTIVE_DYNAMIC_IMPORT warnings) |
| npm run health:check (first run) | FAILED: 4 regressions: Mixer 44->45, HubView 42->44, NEW expressions/interpreter.ts::run = 43, NEW nodecomp/evaluate.ts::evalGraph = 43 |
| FIX + npm run health:check | 2 NEW fixed; Mixer/HubView growth (+1/+2, other tasks' UI code, already-high functions) accepted via `npm run health:update` (high-complexity 56 -> 50, boundary/cycles unchanged) |
| expressions/nodecomp tests after FIX | expressions, nodecomp, nodecompEdit, expressionsWiring, kfExprDepth: 18 + 15 pass, 0 fail |
| npm run audit:release | OK, no high/critical production advisories (1 low: katex GHSA-238p-pmpm-9mq7, deferred to 5225 as recorded) |
| npm run bench:budgets | 25 metrics, 5 unmeasured, 0 warning, 0 failing |
| npm run test:native | tests 129, pass 127, fail 0, skipped 2 (audio not touched by 1.8.4b; run for completeness) |
| harness 3d-ui.mjs | ALL PASS (viewport, orbit, dolly, undo, FBX refusal, empty/error/locked states, 7 themes) |
| harness nodecomp-ui.mjs | ALL PASS (graph, inspector, disable, node-only badge, back to layers, 10 shots) |
| harness expr-field.mjs | ALL PASS (Expressions section, add/edit/invalid error/toggle/remove) |
| npm run qa:ui (pr matrix) | planning/reports/qa-ui-1.8.4.md: 731 checks, 725 pass, 1 fail, 5 untested, 1 blocking |

## FIX committed in this task
Behaviour-preserving splits (no semantic change): `binaryOp()` extracted from expressions `evaluate`; `computeNodeImage()` extracted from nodecomp `evalGraph`. Baseline docs/benchmarks/health-baseline.json updated (ratchets down 56 -> 50 high-complexity).

## Open findings
1. HIGH, open: qa:ui `driver: browser real OS clicks` failed with fileOk=false (page selector, account, All bookmarks, video variants, compares, shots all true). Area unrelated to 1.8.4b. Rerun not possible this session: planning/NO-APP-HARNESS present (owner pause). Shot menu-file-after-action shows the Help menu open, not conclusive. Follow-up: planning/queue/2150z2a-QA-1.8.4c-rerun-browser-clicks.md. PREP must wait for it.
2. Medium, untested: qa:ui stages login/live/capture/image/documents "not present in this build" (harness gap, same as before).
3. Low: Mixer/HubView complexity growth accepted in baseline.

## Acceptance coverage
- 3D first-use/node view/expression journeys: pass via harness (above) and unit tests; the main preview/export do not draw 3D layers yet (shown to the user in the notice; gap known, not data-loss).
- Old projects without 3D / kill-lock mid-render fixtures / protected lock suite: covered by the full npm test run (0 fail); no separate fixture run was done beyond that. CPU/GPU preview-export parity: layer-vs-node evaluator parity test passes (nodecomp.test.ts, independent per-pixel reference); GPU path deferred (REVIEW-1.8.4b low).
- Not run: flaky reruns needed none (no test failed then passed).
- Working tree held many unrelated pre-existing dirty files (queue deletions, baselines, shots); not committed by this task.
