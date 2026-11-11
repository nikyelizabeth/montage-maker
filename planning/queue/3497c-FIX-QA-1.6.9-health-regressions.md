# Task

Status: queued
Model: sonnet
Id: FIX-QA-1.6.9-health-regressions
Release: 1.6.9
Lane: A
Size: medium
Depends: QA-1.6.9b
Owns: src/shared, src/main, src/renderer/src/components, scripts/health, planning/reports
Must-not-touch: native, docs/SECURITY.md, test/ui/baselines

## Goal
`npm run health:check` fails with 22 new serious regressions (planning/reports/QA-1.6.9b.md): one new dependency cycle in the src/shared graph, 10 new functions over complexity 40, and complexity growth in already-high functions (App, browser.ts act, MediaPlayer, ExportSetup, render.ts renderBatch/describeBatch, ...). Clear the gate without weakening it.

## Checkpoints
1. Find the edge that created the new src/shared cycle (compare with baseline cycles); break it (move types/helpers). Done when `npm run health:check` reports no NEW dependency cycle and `npm run typecheck` passes.
2. Split the new over-40 functions (AudioDeviceSetup, interchangeTimeline, InspectorShell, imageHeaderSize, renderJobBatches, security.ts anonymous#22, handleTimelinePointerDown) into helpers with no behaviour change. Done when health:check no longer lists them and the covering tests pass.
3. Reduce growth in already-high functions where a safe extraction exists; for any left, record reason. Done when health:check passes, or the remaining items are listed for a manager-reviewed `--update` (manager decides; agents never run `--update` unreviewed).
4. Full `npm test` + build before the last commit.

## Manager decisions
No baseline update by the agent. Security/encryption tests are never touched.
