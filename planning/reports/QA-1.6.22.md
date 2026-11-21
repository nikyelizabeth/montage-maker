# QA-1.6.22

Agent: Claude
Result: done
Base commit: f007ab059 (develop). Package version string in output: 1.6.21.

## Journey status (first)
- Journey harness not re-run for compositing this session. qa:ui pr matrix (731 checks) covers the shipped screens and passed. No journey stage regressed in the checks that ran. The compositing journey (layers, masks, blend, PiP) has unit/graph coverage listed below. In-app compositing journeys are "untested" here, not blocking (no critical/high risk hidden: FFmpeg smoke + graph tests cover export).

## Results (real output)
| Check | Result |
|---|---|
| `npm run typecheck` | clean, no output |
| `npm test` | tests 6499, pass 6488, fail 0, cancelled 0, skipped 11, duration 144 s |
| `npm run build` | electron-vite main, preload, renderer all built OK (only pre-existing INEFFECTIVE_DYNAMIC_IMPORT warnings) |
| `npm run health:check` | OK: 11 cycles (baseline 11), 2 boundary violations (baseline 2), 52 high-complexity (baseline 56), duplication 0.9% (baseline 0.77%); no new serious regression |
| `npm run qa:ui -- --matrix=pr` | PASS: checks 731, pass 726, fail 0, untested 5, blocking 0 (planning/reports/qa-ui-1.6.21.md) |
| build:native / test:native | not run: no native files touched in 1.6.22 |

No test failed then passed on rerun, so no FLAKY.md rows added.

## Compositing coverage (parity evidence)
Test files present and passing in the full run: layers, layerTrack, masks, blendOps, lumaKey, adjustmentLayers, shotMatch, bgLayers/bgLayersOps. Per the commit history, mask export (polygon/Bezier, keyframed clip masks via gray PNG sequence, panel masks) has graph tests plus FFmpeg smoke and a three-frame compare. I did not re-derive per-feature preview/export pixel parity in this session beyond the full suite passing.

## Not-shipped claims
Searched docs/help/video: no depth, relight, NR, rolling-shutter or hyperlapse feature is claimed (only unrelated "bit depth" text). GPU compositor not required for pass.

## Known limits (from REVIEW/FIX commits, not new)
Keyframed masks on layers are not animated in preview, and the Inspector notice says so (narrowed to layers). Panel/layer export per frame queued earlier (0900z1e) and landed in f007ab059.

## Findings
0 critical, 0 high. No fix tasks needed before prep.

## Notes
- Working tree had many pre-existing modified/untracked paths (docs/FLAKY.md, HEALTH.md, journeys, planning shots) on entry; I did not commit them.
- The 5 qa:ui untested checks are the matrix's own "untested" rows, non-blocking.
