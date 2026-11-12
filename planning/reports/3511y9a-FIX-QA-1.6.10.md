# 3511y9a-FIX-QA-1.6.10 report

Agent: Claude
Result: partial (checkpoints 1, 2, 4 done; checkpoint 3 triaged but not cleared)
Commit: 44f9619a (develop)

## 1. health:check: DONE
Health failed on 4 functions, not 2 (two more came from later lane A commits). All fixed by extracting helpers, no behaviour change:
- `src/main/browser.ts::act` 215 -> baseline: `captureActiveStill()` and `actTestMenu()` extracted.
- `src/renderer/src/components/BrowserView.tsx::BrowserView` 67 -> baseline: `useParkedStill` hook, `ParkedStill` component, `parkHides`.
- `src/renderer/src/components/ExportSetup.tsx::ExportSetup` 105 -> baseline: `AlsoMake` component (3514nbb1a).
- `src/main/interchange/model.ts::interchangeTimeline` 59 -> baseline: `soundFlags()` (3514gb cp1).

Output: `Health check OK: no new serious regression (historical debt is reported only).` Baseline not updated.
Typecheck clean. Tests: browserBoxes + browserOverlay + appOverlay 13/13 pass; interchange + exportNormalView 19/19 pass.

## 2. browser-real-clicks driver check: DONE
`hw.ps1 check planning/app/checks/browser-real-clicks.mjs` (1366x768 mirage): `pageOk: true`, menusOk, helpOk, fileOk, accountOk, allBmOk all true, overall `ok: true`.

## 3. Visual triage: NOT cleared
`qa-ui-harness.mjs --matrix=pr --only=1920x1080@100`: 203 results, 9 fail, 5 untested. The failing rows in this run were home / dialog-command-search / settings in mirage, light and hc at 1920x1080@100 (0.58%-6.54%), not the profile/music rows QA listed, so the set moves between runs.
I read home-mirage-1920x1080@100 (app) against its baseline: the only difference is the Home "Recent projects" card and the "Today" row for project `f1`: the baseline shows a "1 gap in coverage" badge for f1, the app shot does not, so the page is shorter. Same cause for every Home-based row. That is project-state drift (shared f1 fixture / coverage analysis), not a CSS change. I did not refresh any baseline, and test/ui/baselines is clean (harness only rewrote planning/app/shots/qa-ui, which was already dirty). I did not run the @150 combo or the profile/music rows.
Next step is in QA-1.6.10b checkpoint 3 (find why f1 loses its badge before touching baselines).

## 4. Follow-up
Queued planning/queue/3511y9b-QA-1.6.10b.md (re-run plus qa-engineer review).

Deviation: the task names only browser.ts/BrowserView.tsx; I also edited ExportSetup.tsx and interchange/model.ts because health:check failed on them too.
