Task: T32-stage-d-recheck · Result: partial

Changes:
- `src/renderer/src/components/TimelineView.tsx`: `onWantHeight` prop, called when the Storyboard is opened; zoom buttons wrapped in `.tl-zoom`; selection hint gets `.tl-hint` (ellipsis, full text in title).
- `src/renderer/src/App.tsx`: Advanced Timeline passes `onWantHeight` and grows the bottom pane to at least 440 px (saved layout, only if smaller).
- `src/renderer/src/components/TransportBar.tsx`: the "1x" reset button shows the current rate; the separate readout is removed (no double speed).
- `src/renderer/src/styles.css`: `.tl-zoom`, `.tl-hint`, narrower `.tl-jump`.
- `docs/HANDOFF.md`: Verification log entry.
- `planning/app/checks/t32-*.js`: check scripts.

Commits: one commit "TSM: stage D fixes and recheck".

Checks: typecheck clean; full `npm test` 846 pass / 0 fail; `npm run build` ok.

Deviations / open questions:
- Only one scene was available (p16: 1 scene, 16 panels, 3 photos, no music). Timeline Split cuts clips, and the toolbar Duplicate duplicates clips; no way found to add scenes without a file dialog or extra tooling. Not checked: several scenes at once, reorder + undo, duplicate an inserted scene, empty-panel flag, music-as-reference. Planner: please provide a multi-scene project (inserted cards, an empty panel, a music track) openable with `start.ps1 <path>`.
- The test window cannot go below about 1084 px wide, so the 420 px toolbar check was not possible.
- Storyboard pop-out not checked.
- The reset-speed button now shows the rate ("2x") and resets on click; at 1x it is disabled.

In-app checks:
- Outline height with Storyboard opened (pane 440 px, outline 260 px): pass, `planning/app/shots/t32-19-outline.png`, `t32-20-expand.png`.
- Expand scene shows Panels (16) with "Panel N 1 clip": pass, `planning/app/shots/t32-22-narrow.png`.
- Show in Timeline moves playhead (DOM check only, single scene at 0): pass, weak.
- Toolbar one row at 1424 px, single "1x": pass (`t32-19-outline.png`); at about 1084 px two rows, controls grouped: pass (`t32-22-narrow.png`).

Manual checks needed: multi-scene outline (reorder, undo, duplicate), empty panels, music reference, pop-out Storyboard, toolbar at about 420 px in a pop-out Timeline.
