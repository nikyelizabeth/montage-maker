Task: T33-narrow-panel-layouts-and-zoom-polish · Result: done (with gaps listed under Deviations)

Changes:
- `src/renderer/src/styles.css`: `.card-list li` (inserted-scene rows) now wraps; name on its own full-width row (wraps long text), select flexes, Remove stays whole and right-aligned. `.field` grid: label column keeps its longest word, control column can shrink, inputs/selects `min-width:0`, buttons not stretched. `.hint/.muted/.panel p/.warn-box p` get `overflow-wrap:anywhere`.
- `src/renderer/src/components/TopBar.tsx`: Mixer, Tutorial and the brand name are now collapsible (go into the ⋯ menu, in that order, after the existing items). Before, at 900 px Export, Tutorial and ⋯ were pushed off the right edge.
- `src/renderer/src/preview/fit.ts`: new `stepZoomSnap` + `FIT_SNAP` (6%): zoom-out landing at or just above Fit returns Fit; zoom-in from below Fit that would reach Fit goes to Fit.
- `src/renderer/src/components/PreviewPlayer.tsx`: +/- buttons, keys and Ctrl+wheel use `stepZoomSnap`.
- `test/previewFit.test.ts`: unit test for the snap logic.
- `docs/RELEASE-1.3.1.md`: one line added.
- `planning/app/checks/t33-*.js`: test helpers.

Commits: 84c266c UI: narrow panels lay out cleanly (properties, buttons, descriptions); preview zoom snaps to Fit

Checks: typecheck clean. `npm test`: 501 tests, 501 pass, 0 fail. build ok.

Agent findings: none consulted.

Deviations / open questions:
- HANDOFF/CHECKLIST not touched (not requested).
- The audit only sees what is in the DOM: Effects rule cards, Library with items, Jobs with jobs, Text panel with a selected text and the Layout designer were not exercised. Mixer panel not separately audited.
- Panels not dragged by hand; 900 px viewport (narrower than the 1100x700 real minimum) used instead.
- Zoom snap in-app not exercised; unit test only.

In-app checks (all pass after the fix; shots in planning/app/shots/): t33-before-01.png (FAIL before), t33-after-01.png, t33-after-900.png, t33-select-900.png, t33-clip-900.png, t33-dlg-export-900.png, t33-views-1100.png, t33-views-900.png, t33-settings-1100.png, t33-settings-900.png, t33-fit-1920.png, t33-fit-2560.png, t33-fit-1280.png (stage inside its scroll container for 1920x1080, 1080x1920, 1080x1080, 5120x1440, 3440x1440 at each window size).

Manual checks needed: Effects rule cards, Layout designer, Text panel, Library and Jobs at 1100x700 with Properties dragged to its narrowest; zoom out to Fit via − / Ctrl+wheel; check which top-bar items moved into ⋯ at 1100x700.
