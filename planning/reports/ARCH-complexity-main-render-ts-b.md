# ARCH-complexity-main-render-ts-b
Agent: Claude
Result: done

## What
Pass 2, no behaviour change. Own-body logic of `src/main/render.ts::renderBatch` moved to module-level helpers in the same file:
- `runOutputSetup`: scratchJ2k, part file, `sealing`, sealed warning, `route` (sealed/scratch routing; same call order).
- `prepareRunOverlays`: output-file snapshot, Music Video picture modulation + simplified warning, burn-in plan, overlays, overlay key. `filesUnder` replaces the inner `workFiles` closure.
- `checkRunVersions`: versions list, version check (same error text), `skipMain`.
- `prepareOutputDirs`: cache dir + `markOutputDir` for output and version folders.

## Evidence
- `renderBatch#1`: 59 -> below 40 (no longer in the health:metrics `complexity.high` list; high-complexity count 60 -> 59).
- `npm run typecheck`: clean.
- Covering tests (renderDirectPath, renderPictureStream, renderSharedCompose, sealedRouting, publicSafeMontage): tests 15, pass 15, fail 0 (real-ffmpeg parity, sealed export cancel/lock included).
- `npm test`: tests 6244, pass 6234, fail 0, skipped 10.
- `npm run build`: built.
- `npm run docs:map` regenerated MAP.md; `docs:map:check` was stale before regenerating.
- `npm run health:check` still FAILS with 8 regressions, none in render.ts (shared cycle, TimelineView, ClipInspector, audio.ts, migrate.ts, parseTimelineView, segmentKey, onKeyDown); pre-existing, not caused by this change. The render.ts entry is no longer in the high list.

## Commits
See CODEX-LOG line.

## Follow-up
None for this task. The health:check regressions above belong to other tasks.
