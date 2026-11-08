Task: UI12-qol · Result: partial

Changes:
- `Header.tsx`: save-state text now has a tooltip and `role="status"` (Saved / Unsaved with Ctrl+S hint and recovery-copy note / Saving…). The Saved/Unsaved/Saving indicator already existed.
- `ExportChecks.tsx`, `ExportSetup.tsx`, `RenderDialog.tsx`: the "missing media" finding in "Before you export" now has a "Find missing files…" button. It reuses the existing relink flow (`onRelink` → `startRelink`) and closes the export window, same as the render-time missing-files check.

Already present, so no code (checked by reading):
- Export readiness summary: `ExportChecks` already lists missing media, empty montage, scene pacing/long scenes, loudness and text overlap, plus an estimate panel.
- Missing-media warning: the Library has a "Find moved or renamed files" button, and the render-time check has "Find missing files…".

Not done (proposals, not code):
1. Selection/duplicate feedback: a short toast such as "3 selected" or "Duplicated 2 scenes" after the action. It needs a shared toast helper; I did not survey the existing notice mechanism.
2. Drag-and-drop previews and panel drop-target highlight: check `store/panelDropScope.ts` and the panel drop handlers, then add a consistent highlight class. This needs visual checks.
3. Consistent naming prompts: an audit of rename/new-name dialogs (project F2 rename, folders, presets, layouts) for one wording and one validation pattern.

Commits: f710b32 UI 1.6.2: UI12-qol Save-state tooltip, Find missing files from export checks

Checks: `npm run typecheck` clean. Full `npm test`: 1658 tests, 1657 pass, 0 fail (one not counted as a pass, probably skipped; not investigated). No new test: no control was moved, and the new button is wired to the existing relink path.

Agent findings: none consulted.

Deviations / open questions: the task is only partly done. Three of its six items are proposals above, because I did not find a small, safe change for them. Screenshots at 1280x720 / 1920x1080 were not taken.

In-app checks: none. The export-window button and header tooltip were not run in the app.

Manual checks needed:
- Open a project with a missing file, open Export, and confirm "Find missing files…" appears on the missing-media line and opens Relink.
- Hover the "Saved / Unsaved" text in the header and check the tooltip.
