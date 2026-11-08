Task: T29-15-tsm-build-step-15 · Result: done

Changes:
- `src/shared/montage/panelStructure.ts`: pure `addButtonState`, `removeButtonState`, `panelOpMessage`.
- `src/renderer/src/store/panelStructure.ts` (new): `addPanelNow`/`removePanelNow`. The editor goes through ops `panel.add`/`panel.remove` (source `user`, one undo step). A pop-out sends the same recipe as an edit intent. Removal also remaps `hiddenRows`.
- `src/renderer/src/store/project.ts`: `isViewWindow()`.
- `src/renderer/src/components/AddPanelButton.tsx` (new): shared button; disabled with the reason as tooltip and visible hint.
- `LayoutPanel.tsx`: AddPanelButton.
- `TimelineView.tsx`: "+" on the Panels header (editable only), right-click menu on the header or a row label (Add, Rename, Remove…), `ConfirmDialog` with the `describeRemove` text, transient result note in the toolbar.
- `test/panelStructure.test.ts`: button-state and message test.
- HANDOFF (Completed, Verification log), CHECKLIST, plan ("Changes during build").

Commits: 4b263f0 TSM: plan task 15: panel UI (add, remove, rename menu, AddPanelButton)

Checks: `npm run typecheck` clean. `panelStructure.test.ts` 9/9. Full `npm test` and build not run (not the last task of a stage; C7 does them).

Deviations / open questions:
- No separate Preview layout-editor entry; the Layout panel is the entry. Remove from Preview and reorder are C6.
- Pop-out add/remove uses `store.edit` (the `ViewRouter` has no `ops` method), so those are not in the op audit. Same precedent as `renamePanel`.
- `UiState.panel` and other editor state keyed by panel index are not repaired after a removal (only `hiddenRows` is). For C6/C7.
- Storyboard entry for AddPanelButton is D3.

In-app checks: none (the UI was not run).

Manual checks needed:
- Timeline: "+" on the Panels header adds a panel and Ctrl+Z undoes it. It is dimmed with automatic layouts on and at 64 panels.
- Right-click a row label: Remove shows the confirmation text, the panels after it move up, and hidden rows follow.
- The same in the detached Timeline.
- Layout panel: the Add panel button and its disabled hint.
