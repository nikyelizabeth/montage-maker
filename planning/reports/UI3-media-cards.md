Task: UI3-media-cards · Result: done

Changes:
- `src/renderer/src/components/MediaLibrary.tsx`: cards rebuilt (thumbnail + one-line truncated name; badges for type, duration, used/unused dot, missing ⚠, lock 🔒, selected; hover strip with ⋯ and ✕). View selector (Comfortable/Compact/Detailed/List) and size slider, remembered per window in sessionStorage (not in the project). Per-card filter dropdown removed. The ⋯ button and right-click open one menu: Add to panel, Filter (submenu; "Filter for selected…" when several are selected), Use natural length, Reset length, Remove from project. Detailed view keeps the length box and "natural" link, and shows size/resolution/filter.
- `src/renderer/src/components/MediaItemFields.tsx` (new): Inspector "Media item" section with Filter and Length for the selected items. It shows Mixed when they differ, edits the same `filter` / `durationOverride` fields, and makes one undoable edit.
- `src/renderer/src/store/librarySelection.ts` (new): publishes the selected Library ids to the Inspector.
- `src/shared/mediaPatch.ts` (new): pure helpers (batch patch, common value, view prefs and metrics).
- `montageSections.tsx`, `shared/inspector.ts`, `ViewPanels.tsx`, `AdvancedView.tsx`: register the `mediaItem` section under "Media & Timing" (reachable for every kind). It is not added to `PANEL_SECTIONS`, so there is no pop-out and the UI-0 inventory is unchanged.
- `VirtualGrid.tsx`: optional `style` prop. `styles.css`: badge, hover-strip and view styles, with `--thumb-h`.
- `test/media-cards.test.ts` (new) and `planning/app/checks/ui3-cards.mjs` (new, gitignored).

Commits: 8a6264e UI 1.6.2: UI3-media-cards Large responsive Media cards, four views and size slider, filter moved off the card face

Checks:
- `npm run typecheck`: clean.
- `test/media-cards.test.ts` + `test/inspector.test.ts`: 21/21.
- Full `npm test`: 1616 tests, 1615 pass, 0 fail. The first full run failed `appearance.test.ts` token coverage because of a hex colour fallback I had added. I removed it and the rerun is green.
- `npm run build`: ok.

Deviations / open questions:
- The Media item section reads the Library selection published by the docked Library of the editor window. A pop-out Library or Inspector window does not share that selection and shows the hint text instead. The same limitation already existed for the "Library item" kind.
- The per-card length box now shows only in the Detailed view (plus the Inspector and menu). The task named only the filter dropdown for removal. Length stays reachable and the fields are unchanged.
- List view has no dedicated "play" layout. Hover play is kept through the same `Thumb`.
- I did not run a DPR 1.5 pass or a detached Library/Inspector pass.

In-app checks (`node planning/app/checks/ui3-cards.mjs`, 11 checks, all PASS):
- All four views at 1280 and 1920 render with no select on the card, badges present and no overflow: `planning/app/shots/162-ui3-{comfortable,compact,detailed,list}-{1280,1920}.png`.
- Inspector Media item shows Filter and Length for a selected card: `162-ui3-inspector-1920.png`.
- A filter set in the Inspector appears on the Detailed card (Sepia).
- The right-click menu holds Filter…, Use natural length and Remove from project: `162-ui3-menu-1920.png`.

Manual checks needed:
- Hover play on a video card, and the feel of the hover strip and ⋯ menu.
- Drag to reorder, and drag onto a preview panel, in each view.
- The Filter submenu with several cards selected, and the Undo label.
- Group-by headers and the "Where it is used" line in Detailed and List views.
- Real Explorer drag-and-drop import.
