# FIX-QA-1.6.9e-health-profile-hc
Agent: claude
Result: partial (cp1 done; cp2 diagnosed, not fixed; cp3 and cp4 not done; follow-up queue/3498a2b)

## Journey status
No journey changed. Export, estimate, jobs, audio protocol and the two settings screens were refactored with no behaviour change. QA-1.6.9e blockers still open: qa:ui pr visual rows (Home-based) and the browser driver row. health:check blocker is cleared.

## Commit
e93258cb FIX-QA-1.6.9e cp1: six functions back to baseline complexity (Claude)

## cp1 (done): health:check
Extracted helpers, no behaviour change (the metric counts if/for/catch/ternary/case/&&/||/??; nested functions count separately):
- estimate.ts: `batchFileSize` (J2K size scaling out of `estimateSnapshot`) 46 -> 45
- jobs.ts: `j2kOf` (J2K option spread out of `renderJobBatches`) 41 -> 40
- render.ts: `j2kForRun`, `pipelineFile`, `finishJ2kMaster`, `removeUnfinished`, `addChaptersTo`, `partsInSpan` (`renderBatch` 82 -> 76)
- audioProtocol.ts: `validateClipOrSlotRequest` (clip handle cases and plugin-slot default out of `validateEngineRequest`)
- ExportSetup.tsx: `AudioSection`; `AlsoMake` returns null for an empty offer (no ternary at the call site)
- AudioDeviceSetup.tsx: `useEngineWorkers` hook (Processing threads state and effects)
- docs/MAP.md regenerated.

Real output:
- `npm run health:check`: "Health check OK: no new serious regression (historical debt is reported only)." (7 cycles, 2 boundary violations, 53 high-complexity functions, duplication 0.47%)
- `npm run typecheck`: clean.
- targeted tests (estimate, exportVersions, jpeg2000, jpeg2000Export, audioProtocol, audioProtocolV2, audioProtocolV5, engineWorkers, renderPlanScenes, renderSharedCompose): tests 72, pass 72, fail 0. pluginSlotProtocol: tests 6, pass 6, fail 0.
- `npm run docs:map:check` was stale before the regeneration; `npm run docs:map` wrote docs/MAP.md.
- Full `npm test` and `npm run build` NOT run in this session (refactor only; the final QA-1.6.9f runs them).

## cp2 (diagnosed): profile-hc-1920x1080
Read the baseline and the fresh shot (profile-hc-1920x1080@100): the Settings > Profiles dialog is pixel-identical. The only difference is the Home page behind it: the Today card now has two rows (qa-ui and f1, both "1 gap in coverage"), baseline has one, so the Tools cards sit about 38 px lower. High contrast reads fine (text, borders, focus ring, Save button all visible).
`npm run qa:ui -- --only=1920x1080@100` (164 s): 203 results, 9 fail, 5 untested. All 9 are Home-based rows (home, dialog-command-search, settings x mirage/light/hc), every one in region x24-1579 y624-954. HC fails hardest (up to 6.5%) only because its edges are sharper. So this is a Home Today-state difference (rows come from per-profile localStorage, store/todaySteps.ts), not an HC regression. I did not find why f1 is recorded in this run and not when the baselines were made (0065743a, 2026-11-11), so I did not refresh anything: no baseline was changed and test/ui/baselines is clean.

## Not done
- cp2 fix (make the Today state deterministic, or a signed refresh of the Home-based rows): follow-up queue/3498a2b-FIX-QA-1.6.9e-home-today-browser-driver.md.
- cp3 browser real OS clicks driver: `--only` does not run it and I did not find its entry point in the time used; in follow-up.
- cp4 music/profile medium diffs: in follow-up (profile mirage/light are the same Today cause).
- PREP-1.6.9 must still not run; QA-1.6.9f (queue/3498a3) stays after the follow-up.

## Deviations
Parent task named profile-hc as its own regression; evidence says it is the shared Home state. `--only` was used instead of the full pr matrix (pr matrix runs at the end of the follow-up).
