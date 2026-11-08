Task: T29-16-tsm-build-step-16 · Result: done

Changes:
- `src/shared/montage/panelStructure.ts`: `moveMap` (permutation), `movePanel`, `moveRefusal`, `moveButtonState`.
- `src/shared/oplayer/defs.ts`: op `panel.move` (project, safe).
- `src/renderer/src/store/panelStructure.ts`: `movePanelNow` (editor: op as `user`; pop-out: edit intent); hidden rows follow.
- `src/renderer/src/components/TimelineView.tsx`: "Move panel up / down" in the panel label menu.
- `test/panelStructure.test.ts`: +2 tests (permutation and reference integrity; refusals, op, undo).
- HANDOFF, CHECKLIST, plan ("Changes during build").

Commits: 46545e8 TSM: plan task 16: panel.move and reorder menu (C6)

Checks: `npm run typecheck` clean; `panelStructure.test.ts` 11/11; `oplayer.test.ts` 9/9. Full `npm test`/build not run: the plan's stage-end is C7, not this task.

Deviations / open questions:
- "Task 16" = C6 (section 5 numbering; section 10.3 puts `panel.move` + UI in C6).
- Semantics (plan default, recorded): layout slots are positional and stay; the panel with its settings/media/mirrors/clips/texts/overlays takes the slot of its new number. Generated scenes re-sorted by index and set `fixed`.
- Reorder UI is Move up/down in the label menu, no drag.
- `UiState.panel` (selected panel) is not repaired after move/remove; `panel.restore` still unbuilt.

In-app checks: none (left to C7).

Manual checks needed: right-click a panel label, Move up/down: clips, names and media assignment follow the panel; Ctrl+Z restores; the item is disabled with auto layouts on and at the ends; works in the detached Timeline.
