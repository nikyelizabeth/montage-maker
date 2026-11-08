Task: T38-small-fixes · Result: done (item 3 skipped, see below)

Changes:
- `MediaLibrary.tsx`: merge notice clears when media list length changes after the merge (Undo/Redo/other project); Sort-by change sets the key's default direction.
- `src/shared/mediaOrder.ts`: `defaultDesc(key)`; `src/shared/library.ts`: `defaultLibraryDesc(key)`; `LibraryView.tsx` uses it.
- `src/main/pickerPage.ts`: picker and username form use the main window's dark tokens.
- `planning/app/checks/t38-picker-look.js`: renders the picker CSS in the test window.

Commits: aec4c28 Small fixes before 1.5.0

Checks: typecheck clean; `npm test` 962 pass, 0 fail; build OK.

Deviations / open questions:
- Item 3: no HANDOFF item marked small/safe; nothing changed.
- Notice clears on item-count change, not by hooking Undo/Redo.
- The real picker window could not be reached (test instance locked); the picker CSS was rendered in the app window instead.

In-app checks: picker look pass, `planning/app/shots/t38-picker-look.png` (rendered copy). Media notice and sort direction not checked.

Manual checks needed: real picker after sign-out (no white flash; its window has no backgroundColor); merge → Undo notice; sort directions in Media panel and Library.
