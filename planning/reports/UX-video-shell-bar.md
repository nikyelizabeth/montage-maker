# UX-video-shell-bar

Agent: Claude
Result: done

## What
Advanced montage now has the studio bar of VideoEditorV3 under the 28 px menu row: logo symbol, Video/Music/Combined pill, centred project title + save status, Edit/Export page tabs, Quick/Advanced segmented control, More menu. The old second row (view tabs, tool buttons, undo/redo, estimate, Export, Assistant) is gone in this mode. Quick mode keeps the old row.
Touched: `src/renderer/src/components/Header.tsx`, `src/renderer/src/styles.css` (new `.studio-bar` rules), FIDELITY-GATE.md.

## Reachability
Workspaces (Montage/Library/Convert/Split/Jobs/Browser), tools (Save, Import, Text, Effects, Audio, Focus), Undo/Redo: menus + Ctrl K (registry commands, unchanged). Export: Export tab. Estimate, Assistant, Quick/Advanced (narrow windows): More. Running jobs: chip in the bar opens Jobs.

## Tests
- typecheck ok
- `npm test`: 2857 tests, 2856 pass, 0 fail (1 not run); qaUi raw-control allowlist kept by using the shared Button
- `npm run build` ok
- Harness: ux-video-fidelity-shot.mjs PASS (video-advanced-app.png), ux-video-sidebyside.mjs PASS (reports/fidelity/video-advanced.png)

## MISSING (not shown, no fake data)
- "· Montage N" after the title: no montage index in the data model
- Colour page tab: no Colour page exists
- Theme chip: no theme command exists
- Pink Export button in an Export page: no Export page; the Export tab opens the export dialog
Follow-ups: these need their features first (not queued as a task; no owner decision needed).

## Deviations
Bar appears only for Advanced montage (Quick, Library, Convert, etc. keep the two-row header). Below 1100 px Quick/Advanced moves into More; below 700 px the studio switch becomes a menu.
