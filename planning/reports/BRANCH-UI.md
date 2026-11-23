# BRANCH-UI (1.8.4)

Agent: Claude
Result: done

## What / why
UI for project branches on top of BRANCH-core: studio-bar switcher, manager dialog (list, show, rename, delete with confirm, history), compare, selective merge with Keep mine / Take theirs per conflict, `branch.*` commands in the registry (Ctrl K, File > Branches).

Codex/Claude decision: the UI calls the pure BRANCH-core ops (`shared/branches`) from a renderer store (`store/branches.ts`), the same pattern as variations. Every operation is ONE `store.edit` step (so the whole merge/switch is one undo step) and the branches block stays inside the project, so autosave/sealing is the existing project path. The main-process file ops in `src/main/branches.ts` (safety copy + atomic write) are not wired to IPC here; the normal save path writes the project. Safest option: no new IPC surface, no second write path.

## Touched modules
- New: `src/renderer/src/store/branches.ts`, `components/BranchesDialog.tsx/.css`, `components/BranchesHost.tsx`, `test/branchesUi.test.ts`, `planning/app/checks/branch-ui.mjs`.
- Edited: `src/shared/commands.ts` (branch.* only), `src/shared/menuModel.ts` (File > Branches), `src/shared/commandOrganisation.ts` (tiers), `HeaderStudioBars.tsx` (switcher next to the variation switcher), `App.tsx` (host), `docs/spec/2026-11-03-ui-command-map.md`, `test/fixtures/shortcut-snapshot.json`, `test/fixtures/ui-feature-inventory.json` (regenerated), `docs/MAP.md` (regenerated). Conflict wording reuses `CONFLICT_TEXT` from `VariationsDialog` (no second conflict UI).

## Acceptance
- Commands once, Ctrl K: 8 `branch.*` commands (compare/merge/rename/delete/resolveConflict open the same host dialog); test "registered once each" passes.
- Switch uses the BRANCH-core `switchBranch`; media is never copied (test compares the media list before/after).
- Merge: `planMergeFrom` lists items, picked keys apply through `applyMerge`; conflicts only apply with an explicit "Take theirs"; one undo step (test: merge applied, `store.undo()` restores).
- Main undeletable (`canDelete` false, Delete disabled, refusal text); the viewed branch also stays.
- Lock mid-merge: the merge is a single synchronous edit, so a lock cannot interleave; dialog is only a view and closes on unmount.
- NOT built / honest gaps: "A/B compare" shows the change list and lets the user switch the preview between branches; there is no side-by-side playback (no contract for it existed in the repo). Merge of music/instrument and scene timing is refused by BRANCH-core with a reason shown in the list. Lock-mid-merge and a merge list with real changes were not harness-tested (no edit hook in the app; covered in unit tests).

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/qaUi.test.ts ... branchesUi variationsUi` (qaUi, shortcutSnapshot, automation*, uiSecurity*, branchesUi, variationsUi): 124/124 pass.
- `test/commands.test.ts test/uxLabelsShortlabel.test.ts test/shortcutSnapshot.test.ts test/branchesUi.test.ts test/scene3d-export-main.test.ts`: 45/45 pass (after fixing the command-map doc and one redundant shortLabel the full run caught).
- Full suite (dot reporter, before those two fixes): 4 failures: command map doc (fixed), shortLabel (fixed), and 2 in `scene3d-export-main.test.ts` ("temp dir left behind": other concurrent tests' `mm-*` temp folders, unrelated to branches; passes alone 45/45 above). Full suite not re-run after the fixes.
- `npm run build`: ok. `npm run docs:map:check`: current. `npm run ui:inventory`: complete.
- Harness `planning/app/checks/branch-ui.mjs` (hw.ps1, 1366x768, 7 themes): 8/8 PASS (no switcher before a branch, Ctrl K New branch, manager lists main + Alt cut, switcher shows, Alt cut showing, delete disabled for viewed branch, switching back restores main, merge dialog says nothing to merge).
- Shots: `planning/app/shots/branch-manager-<theme>-1366x768.png` (7 themes), `branch-merge-mirage-1366x768.png`. Read: manager (light) and merge (mirage): readable, tokens only. The "i" popover is open in the merge shot (focus on open); cosmetic.

## Board-less fidelity table
| element | expected | app | status |
| --- | --- | --- | --- |
| dialog family | same as Variations | same Dialog/ListRow/Badge/TextField | fixed |
| switcher | next to variation switcher, only with branches | shown after first branch | ok |
| help text | behind "?" | InfoTip in Branches and Merge | ok |
| Merge dialog size | L | uses the 560px dialog width class | low, left |

## Follow-ups
- `planning/queue/2100a141-UIREVIEW-BRANCH-UI.md` (required, Size large).
- Not done: ui qa:ui targeted run and baselines (no baseline row for this screen exists); docs/help page is lane B (Must-not-touch).
