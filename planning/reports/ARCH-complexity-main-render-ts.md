# ARCH-complexity-main-render-ts
Agent: Claude
Result: partial

## What
Bounded extraction from `src/main/render.ts::renderBatch` (no behaviour change):
- `mayRenderDirect` (in `renderComplexityHelpers.ts`, with new `test/renderDirectPath.test.ts`)
- `mixRunAudio` (project mix + Music Video sum + audio args; same order of calls)
- `cleanupRenderRun` (same removal order)
- `protectedRun` const replacing four repeated `privateDir || readsProtectedContent` expressions
`describeBatch` was already below 40 (not in the metrics list) before this task.

## Evidence
- `renderBatch#1` complexity: 75 -> 59 (health:metrics, services maxCx 75 -> 59). Still >= 40, so the "60 high-complexity" count is unchanged.
- `npm run typecheck`: clean.
- New test: 2 pass. Covering tests (exportVersions, renderPictureStream, sealedRouting, renderSharedCompose, publicSafeMontage, fc2KillDuringExport, renderPlanScenes, sceneGolden, sdrGolden, framing, segmentContainer, codecBackends): all pass, including the real-ffmpeg picture-stream and shared-compose parity renders and sealed-export cancel/lock tests.
- `npm run docs:map` regenerated MAP.md.
- Session 2 (checkpoint 3, no code change): `npm run typecheck` clean; `npm test` final run: tests 6244, pass 6234, fail 0, skipped 10 (an earlier run in the same session exited 1 but its output was truncated and a failure line was not seen; the rerun was fully green, so treat as a possible flake, not reproduced); `npm run build` built; `npm run docs:map:check`: "docs/MAP.md is current."
- `npm run health:check` fails with 8 regressions, none in render.ts (TimelineView, ClipInspector, audio.ts, migrate.ts, segmentKey, shared cycle); not caused by this change.

## Commits
898ae61d3

## Follow-up
planning/queue/3599y04b-ARCH-complexity-main-render-ts-b.md (reach < 40, then full tests + build).
The queue prefix 3599y04b was a guess: the parent's queue file was not found in planning/queue, so the manager may rename it.
