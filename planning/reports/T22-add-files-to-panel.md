Task: T22-add-files-to-panel · Result: done

## Changes
- `src/shared/montage/panelAdd.ts` (new): `panelAddRefusal` (mirror panels, automatic layouts, out of range), `panelItems`, `arrangementCurrent` / `keepArrangement` (no-reshuffle rule), `addToPanel`, `removeFromPanel`, `movePanelItem`, `rebuildPanel` (remakes one panel's clips from the generator's lane for it, fitted to the panel's current length; other panels, scene timing, panel effects and links stay).
- `src/renderer/src/store/panelMedia.ts` (new): undoable store actions `addFilesToPanel`, `rebuildPanelNow`, `removePanelItems`, `movePanelMedia`; `panelAddKey` merges the steps of one add (project items, pages of files read from disk, and the rebuild) into one undo step.
- `src/renderer/src/components/PanelAddDialog.tsx` (new): "Add files to panel N…": project media checklist (search), "Add files from disk…" (file picker, then read in like other adds), Library items from right-click. For an Auto panel it asks "Only its own files" (switches to assigned) or "Prefer them (stay on Auto)". Then "Keep the montage as it is" (default) or "Rebuild this panel now", each explained.
- `src/renderer/src/components/PanelMediaList.tsx` (new): in Panel settings, the panel's own files with ↑/↓ (disabled with a tooltip when the panel is randomized), ✕ to take one out, "Add files to panel N…" and "Rebuild this panel now".
- `App.tsx`: `openPanelAdd` (refuses with a notice for mirror panels, automatic layouts, or a locked project), `applyPanelAdd`; the scan accepts a panel target (pages go to the panel, rebuild when reading finishes, no "Assign to panels" prompt afterwards); wires the preview card, Media, Library and Panel settings.
- `PreviewPanels.tsx` / `PreviewPlayer.tsx`: card button "Add files to panel N…" (not on inserted scenes).
- `MediaLibrary.tsx`: right-click on a card → "Add to panel 1…N" (selection or the item clicked).
- `LibraryView.tsx`: right-click on a card/row → "Add to project", "Add to panel N…"; "Selected ▾" gets an "Add to panel" submenu. Locked items are refused (counted in the dialog); protected items use their `mmlib:` source through `assetToMedia`.
- `PanelsPanel.tsx`, `montageSections.tsx`: `mediaList` slot / `panelMedia` in the context.
- `styles.css`: layout for the list and the dialog.
- `helpTopics.ts`: three new points and keywords under "Layouts, scenes and panels".
- `test/panelAdd.test.ts` (new, 8 tests).

## Commits
- `0247187` Panels: add files to a specific panel at any time

## Checks
- `npm run typecheck`: clean.
- `npm test`: 446 tests, 446 pass, 0 fail (including `help.test.ts` and the 8 new `panelAdd` tests).
- `npm run build`: OK.

## Deviations / open questions
- **"Prefer"**: the model can express it without a format change, but only as the existing Auto behaviour: the files always play in that panel, and it keeps its share of the shared media. There is no weighting, and the dialog says so.
- **No-reshuffle rule**: if the arrangement was exactly what the recipe generates, it adopts the new recipe hash (`keepArrangement`) instead of regenerating. "Future clips" means clips made from then on: stretching a scene ("Add more media" uses `laneLists`), "Rebuild this panel now", Reshuffle / Rebuild timeline, or any later recipe change, which regenerates the whole montage as it always has (and the new files are included then). A hand-edited arrangement stays as it is. Removing and reordering in the list follow the same rule.
- **Reorder** swaps the two items in Media order, since play order is Media order. If both items also belong to another panel, that panel sees the swap too (the tooltip says "it moves in Media too").
- **Automatic layouts** ignore per-item assignment, so they refuse with a note rather than offering something that would have no effect. Inserted scenes (intro/outro/break) have no "Add files to panel" button.
- **Rebuild** fits the fresh lane to the panel's existing length, looping it if it is shorter. With synced timing the rebuilt panel uses the generator's slots for the new recipe, so its switch points may no longer line up exactly with the other panels until the next full rebuild.
- HANDOFF/CHECKLIST not updated: TASK.md doesn't say this completes a checklist step.

## In-app checks
Project `%TEMP%\mm-c\t22\p2.montage.json` (2 panels, 6 sample files), isolated test instance.
- t22-01 card → "Add files to panel 2…" opens the dialog with the 4 choices: **pass** · `planning/app/shots/t22-01-card-dialog.png`
- t22-02 tick anim.gif + photo3.jpg, "Rebuild this panel now": panel 2 plays only those, panel 1 unchanged, length 8 s kept, panel switched to assigned, undo "Add files to panel 2", Panel settings lists both: **pass** · `planning/app/shots/t22-02-rebuild.png`
- t22-03 Media right-click → "Add to panel 2…" (item pre-ticked), keep: arrangement byte-identical, not marked edited, panel 2 owns photo1: **pass** · `planning/app/shots/t22-03-media-menu-keep.png`
- t22-04 Panel settings list shows photo1; "Rebuild this panel now": panel 2 = photo1 only, panel 1 unchanged, undo "Rebuild panel 2": **pass** · `planning/app/shots/t22-04-settings-list.png`
- t22-05 Library right-click → "Add to project / Add to panel 1… / 2…"; the dialog shows "1 Library item" (no mode question, since panel 2 was already assigned): **pass** · `planning/app/shots/t22-05-library-menu.png`

## Manual checks needed
- "Add files from disk…" (the native file picker can't be driven by the harness): pick files with and without "Rebuild this panel now". They should land in the panel, with one undo step for the whole add.
- Adding a locked protected Library item: the dialog should count it as "can't be added". Adding an unlocked protected one: it should play from its `mmlib:` source.
- How the Panel settings list feels with many files (it shows 200, then points to the Media panel tab).
