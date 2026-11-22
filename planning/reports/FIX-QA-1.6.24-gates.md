# FIX-QA-1.6.24-gates
Agent: Claude
Result: done

## Commits
- ba18ef2b3 cp1: `src/main/render.ts` extracted `decideSeals` out of `prepareSegments`; `src/renderer/src/App.tsx` extracted `homeView`, `homeTodayLive`, `homeContinue`, `homeOpenToday` out of `appShellPages`. Behaviour unchanged.
- 24cefd5c2 cp2: `src/renderer/src/styles.css`, tighter Home tab padding at <=1400px.

## cp1 health:check
Before: `FAIL NEW high-complexity function: prepareSegments#1 = 42`, `appShellPages#1 = 41`.
After: `Health check OK: no new serious regression (historical debt is reported only).` (52 high-complexity functions, baseline 56). Baseline not edited.
Tests: typecheck clean; renderAudioSealed, renderDirectPath, renderComplexityHelpers, hubSkeleton = 12 pass, 0 fail.
Note: prettier is not permitted unattended, so the moved HubView JSX in `homeView` keeps its old extra indent (cosmetic).

## cp2 qa:ui cause
Cause was a REGRESSION, not a signed UI change: the new Documents tab (1.6.24) made the Home top bar wider than 1366 px, so the page scrolled sideways (horizontal scrollbar at the bottom) and the Lock button / avatar name were clipped; Home, Command Search, Settings and Profile all share that header. Fix: tab gap/padding tightened in the existing `@media (max-width: 1400px)` block. `npm run build` is required before qa:ui (harness runs `out/`).
After fix, 1366x768@100: settings rows pass; high rows gone. Full PR matrix: `Result: PASS`, 731 checks, pass 702, fail 24 (all medium), untested 5, blocking 0.
Remaining 24 medium visual diffs (not refreshed, non-blocking):
- home / dialog-command-search / profile at 1366 and home at 1920: 0.3-0.5% diff in the top-bar tab strip (x243-885, y38-71) = the deliberate extra Documents tab. Left unrefreshed: needs a manager-signed baseline refresh across all themes/scales.
- browser 1366: ~1.66% diff, region x31-975 y88-262; cause not investigated (non-blocking). Follow-up.
No baseline files changed (`git status test/ui/baselines` clean).

## cp3 Documents
Harness matrix still lists `documents` as "not present in this build", yet Documents is reachable (nav tab `Documents`, command `workspace.documents`). Adding a surface needs edits to `planning/app/checks/qa-ui-harness.mjs` (outside this task's Owns) and new baselines for all theme/size rows, so not done here. Follow-up: add `{ id: 'documents', go: nav('^Documents') }` and remove it from NOT_PRESENT.
Real checks (isolated fresh profile via startFresh, not stable data):
- `doc-workspace-open-recover.mjs`: `{"ok":true,"shots":["doc-workspace-empty.png","doc-workspace-edited.png","doc-workspace-recover-offer.png","doc-workspace-recovered.png"]}`
- `doc-pdf-annotate-save.mjs`: `ok:true, hasEditor:true, annCount:2, sigCount:1, originalPreserved:true, workingChanged:true`

## Full test
`npm test`: tests 6743, pass 6731, fail 0, cancelled 0.

## Follow-ups
1. Harness Documents surface + baselines (needs Owns on qa-ui-harness.mjs).
2. Manager-signed baseline refresh for the Documents tab rows; investigate browser-* 1.66% diff.
