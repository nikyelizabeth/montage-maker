Task: QF1-security-fixes · Result: partial (all six fixes done and unit-tested; the R6 in-app check was not run)

Changes:
- `src/main/extract.ts`: R1. Private jobs get the neutral title "Private download" (`privateJobTitle`). No provenance (page URL/title) is attached to the job or asset when `sel.private`. The real page title stays in memory only, for file naming. Plaintext claim verified: for an unencrypted destination, `withSource` saved `source` (page URL/title) with the job, and the job title carried the host.
- `src/main/ipcGuard.ts`, `src/main/playerWindow.ts`: R2/R3. `closeViews()` (used by every lock and shutdown path) now runs `onViewsClosed` hooks. The player registers one that drops the queue and calls `settleAll`, so waiting `player:act` requests are answered immediately. `closePlayerWindow` was previously never called. `takePlayerQueue` returns null while locked. `probeForPlayer` accepts only exact paths from the pending queue, so UNC, relative and traversal paths are refused.
- `src/main/browser.ts`: R4. `historyDelete` and `historyClear` are refused from private windows.
- `src/renderer/src/components/BrowserView.tsx`, `docs/SECURITY.md`: R5. The History settings text and a new SECURITY section say history is plaintext on disk when app encryption is off. The section also covers R1-R4 and R6.
- `src/shared/workspaceMode.ts`: R6. `studioWindowPlan` never docks or opens the `browser` window, so a Studio switch cannot re-host the tabs. The existing `rehostBrowser` runs only on dock/pop-out of the Browser.
- `test/qaFixes162.test.ts` (new): 6 tests, one per fix. Main-process modules import `electron`, so R1-R5 are source-pattern assertions in the style of `player.test.ts`. R6 is a behavioural test of `studioWindowPlan`.

Commits: a599f66 QA fixes 1.6.2: private extraction, player lock, history, studio switch

Checks: `npm run typecheck` clean. Full `npm test` ran 1679 tests: 1678 pass, 0 fail, 1 skipped. `npm run build` OK.

Agent findings: none consulted.

Deviations / open questions:
- Source-pattern tests only check the code is present. They do not run the lock or private-window paths in a live app.
- A private job's saved file is still named from the page title, in memory only. The filename is the user's own output.
- HANDOFF and CHECKLIST were not updated, because TASK.md did not ask for it.

In-app checks: none. The R6 check (open a page, scroll, switch Video->Music->Video) was not run.

Manual checks needed:
- R6: with the Browser open, scroll a page, switch Studio Video->Music->Video, and confirm the page and scroll position are unchanged (the Browser docked, then popped out).
- R1: start a download from a Private Browsing window, close the window, and confirm Jobs shows "Private download" with no host. Also confirm the saved asset has no source.
- R2: lock the app while the player has a pending action, and confirm the player closes at once.
