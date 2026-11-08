# UX-old-shell-pages

Agent: Claude
Result: done

## What / why
Tool pages (Library, Convert, Split/Trim, Jobs, Browser) and Video Quick mode still used the old second header row (pill tabs). They now use the shared `studio-bar` (same as Advanced Video / Music / Combined) under the menu row:
brand mark, studio picker, centred page title (a menu that is also the page picker: Montage, Library, Convert, Split / Trim, Jobs, Browser), jobs chip, page tools, Undo/Redo, Quick/Advanced, estimate, Export, Assistant, More.
No destination was removed: every page stays reachable from the page-title menu, Tools/Browser menus and Ctrl K.

Touched: `src/renderer/src/components/Header.tsx` (row 2 replaced), `src/renderer/src/styles.css` (two `.studio-bar` rules), `src/shared/tours.ts` (tour target `.view-tabs` -> `.studio-bar-title`), harness check `planning/app/checks/ux-old-shell-pages-shots.mjs`.

## Tests
- `npm run typecheck`: ok
- `npm test`: tests 2873, pass 2872, fail 0 (includes uiReachability)
- `npm run build`: ok
- Harness (hw.ps1 check ux-old-shell-pages-shots.mjs): every page has `studio-bar`, no `.header-row2`, no `.view-tabs`, Undo/Redo inside the bar.

## Screenshots (1440x900)
planning/reports/fidelity/shell-pages-{video-quick,library,convert,split,jobs,browser}.png

## Not done
Nothing in scope. Fidelity sign-off is the manager's.
