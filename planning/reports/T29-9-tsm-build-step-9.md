Task: T29-9-tsm-build-step-9 · Result: partial (core done; some label sites left)

Changes:
- `src/shared/types.ts`: `PanelConfig.name?`.
- `src/shared/montage/generate.ts`: `name` stripped from `recipeHash` (a rename never makes the arrangement stale).
- `src/shared/montage/panelName.ts` (new): `cleanPanelName`, `panelLabel` ("Panel 3 - Left"), `panelShort`, `setPanelName`, 40-char cap.
- `src/shared/oplayer/defs.ts`: op `panel.rename` (project, safe).
- `src/renderer/src/store/panelNames.ts` (new): `renamePanel` via `store.edit` (one undo step; works in pop-outs).
- `TimelineView.tsx`: row labels show name (ellipsised), text target labels, double-click on a row label opens the rename prompt.
- `PanelsPanel.tsx`: card labels, name field in Panel settings. `AssignDialog.tsx`, `PanelVisibility.tsx`: labels.
- `test/panelName.test.ts` (new); docs: plan "Changes during build", HANDOFF, CHECKLIST.

Commits: cc06aad TSM: plan task 9: panel names, panel.rename and labels (B4)

Checks: `npm run typecheck` clean. panelName (3), oplayer (9), timelineView (9) tests: 21/21 pass. Full `npm test`/build not run (not a stage-end task).

Agent findings: none consulted.

Deviations / open questions:
- Task numbering: plan §5 (B4 = labels and names, matching CHECKLIST and the previous commit "task 8 = B3") was used; §10.7 would list task 9 as a different B item (Music group, already done in task 8). Please confirm.
- Not converted to named labels (many small sites): Mixer, Effects, Text/Layers scope lists, Export setup, LayoutEdit, PreviewPanels hit title, Library "Panel N…" menu, Storyboard media browser, Summary notes. `panelLabel` is ready; recorded in the plan.

In-app checks: none (not run; to be done at B7).

Manual checks needed: double-click a timeline panel label (editable mode) and rename; name field in Panel settings; clear name restores "P3"; rename undo; pop-out rename; narrow label column ellipsis.
