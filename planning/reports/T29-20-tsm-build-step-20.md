Task: T29-20-tsm-build-step-20 (plan task 20 = D3, Storyboard actions) · Result: partial

Changes:
- `components/Storyboard.tsx`: bar controls (editable window): panel-layout select for the selected inserted scene, shared `AddPanelButton`, "Show in Timeline"; tile strip scrolls to a scene selected elsewhere.
- `components/InsertedScenes.tsx`: exported `PanelsSelect`, `gridLayout`, `gridOf` (no logic change).
- `components/TimelineView.tsx`: `onShowInTimeline` wiring (seek + reveal).
- Docs: plan "Changes during build", CHECKLIST, HANDOFF verification log.

Commits: 34ff9b7 TSM: plan task 20: Storyboard actions (D3)

Checks: `npm run typecheck` clean. `scenes`, `storyboard`, `storyboardOutline` tests: 21/21 pass. No new test (UI wiring over existing, already tested `setScenePanels`/`moveScene`). Not a stage end, so no full `npm test`/build.

Agent findings: none consulted.

Deviations / open questions:
- Add panel is project-level (`panel.add`), not scene-scoped: `panel.restore` (scene-local) was never built (C4 note). Scene-scoped restore needs it.
- Layout change is for inserted scenes only; generated scenes need the custom-layout path via `panel.*` (not done).
- Reorder and Storyboard-to-Timeline click jump already existed; clip/panel jump from the Timeline into the outline not done.
- `scene.duplicate` is D4 (task 21), not in this task.

In-app checks: none (not a stage end; D5 does them).

Manual checks needed: Storyboard bar shows layout select (inserted scene selected), Add panel and Show in Timeline; selecting a scene in the Timeline scrolls the strip; works in the detached window.
