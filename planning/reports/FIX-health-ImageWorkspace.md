# FIX-health-ImageWorkspace
Agent: Claude
Result: done

## What / why
`npm run health:check` failed on new high-complexity `ImageWorkspace#1` (58 >= 40). Split presentational/handler code out with no behaviour change:
- `components/image/imageWorkspaceParts.tsx` (new): CropTab, AdjustTab, FilterTab, SyncDialog, MergeDialog, Notices, PreviewStage, EditPanel.
- `components/image/imageWorkspaceTools.tsx` (new): ThumbnailHost, SocialHost, runMergeAction, runSyncAction.
- `ImageWorkspace.tsx` keeps state and wiring. Baseline NOT updated.

## Evidence
- `npm run typecheck`: clean.
- `npm run health:check`: "Health check OK: no new serious regression" (52 high-complexity functions vs baseline 56, duplication 0.93% vs 0.77% reported only).
- image tests (quick-edit, sync-edits, merges, thumbnail, social-templates, keymaps): 37 pass, 0 fail.
- harness `planning/app/checks/image-studio-ui.mjs` via hw.ps1: ALL PASS. No visual change (markup copied verbatim); no new screenshots.

Deviation: full `npm test`/build not run (small refactor, not last commit of a stage).
