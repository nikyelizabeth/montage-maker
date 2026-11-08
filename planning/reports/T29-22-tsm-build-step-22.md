Task: T29-22-tsm-build-step-22 (plan task 22 = D5, stage D verification)
Result: done (docked in-app checks only; see open items)

Changes:
- docs/HANDOFF.md: Completed entry + Verification log for task 22.
- docs/CHECKLIST.md: D5 ticked.
- docs/spec/2026-11-02-tsm-plan.md: "Changes during build" note for D5.
- No source changes. Check scripts `planning/app/checks/t29-22-*.js` (gitignored).

Commits: a415d8c TSM: plan task 22: Stage D verification (D5)

Checks:
- `npm run typecheck`: clean.
- `npm test`: 819 tests, 819 pass, 0 fail.
- `npm run build`: ok.

Agent findings: none (qa-engineer not consulted: the task did not ask for it, and CLAUDE.md/plan reserve it for E6).

Deviations / open questions:
- Task 22 was matched to D5 (the 22nd commit-numbered task; tasks 18-21 = D1-D4).
- Not checked: detached window, 200-scene performance, scene reorder, effect of "Show in Timeline", Storyboard-to-Timeline clip/panel jump (not built).
- Known gaps from D3/D4 still open: no Duplicate button for `scene.duplicate`, no scene-scoped restore panel, no layout change for generated scenes.
- The docked Timeline at default size shows only about one Outline row; expanded sections were confirmed from the DOM, not seen on screen.

In-app checks (fresh isolated data, docked, project of 3 inserted cards + 1 generated scene, no media):
- Outline switch shows 4 scene rows: pass. planning/app/shots/t29-22-e-outline.png (seen)
- Expand a scene: Panels (0) / Text (1) / Backgrounds (1) / Overlays (0): pass (DOM). planning/app/shots/t29-22-f-actions.png
- Click scene title selects it and moves playhead to 0:03.00: pass (screenshot shows 0:03.00).
- Layout select on inserted scene -> 2 panels; outline reads "2 empty panels"; Properties shows "2 panels (2 x 1)"; undo entry "Scene panels (2)": pass. planning/app/shots/t29-22-g-edit.png (seen)

Manual checks needed:
- Outline in the detached Timeline window; a 200-scene project (scroll smoothness); Show in Timeline; reorder in the Storyboard; enlarge the dock and look at expanded Outline sections.
