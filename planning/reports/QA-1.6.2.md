Task: QA-1.6.2 · Result: blocked (gate not passed: open security items and an incomplete in-app matrix)

Copy of planning/REPORT.md, in short:
- Fixed and committed (4414d81): Music/Combined entries now hidden while the `musicStudio` flag is off (`src/shared/commands.ts`, `App.tsx`, `Header.tsx`, `test/studioNav.test.ts`).
- typecheck clean; full npm test 1673 tests, 1672 pass, 0 fail (1 skipped); build ok; h1 Preview-vs-export 11/11 pass.
- senior-engineer open items: R1 private extraction job may store URL/title in plaintext (`extract.ts:1208`); R2 lock does not settle pending player:act, and `player:take` has no lock check (`playerWindow.ts:32,89`); R3 `probeForPlayer` accepts any path including UNC (`playerWindow.ts:131`); R4 `historyDelete`/`historyClear` callable from private windows (`browser.ts:1399,1405`); R5 history plaintext when encryption is off (docs); R6 Studio switch can re-host Browser tabs (`App.tsx:1496`).
- qa-engineer missing tests: old-project save round-trip, hand-edited studios/workspaceMode, feature-inventory link test, locked/hidden/decoy Home test.
- UI0 problem still visible: at 1280x720 the Library toolbar fills the pane, so no media cards show without scrolling.
- Not done: DPI 100/150/200, two profiles, locked/hidden/decoy in-app, media player MP1/MP2 checks, DAW journeys 2 and 5, startup preference matrix, workspace switching during an export, old-fixture export identity, 5,000-item in-app numbers.
See planning/REPORT.md for the full report.
