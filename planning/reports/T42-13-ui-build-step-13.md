# Report

Task: T42-13-ui-build-step-13 (plan task 13 = H6, menus part 1) · Result: done

## Changes
- `src/shared/commands.ts`: new need `selection:clip` (`ctx.clipSelected`); `view.modeQuick`/`view.modeAdvanced`; `playback.stop/reverse/slower/faster/normal`; `timeline.zoomIn/zoomOut/zoomFit`; the local timeline/preview commands now need Montage (and a selection for Duplicate/Remove).
- `src/shared/menuModel.ts`: Edit, Trim, Timeline, Clip, Playback menus; View gets the mode rows.
- `src/renderer/src/store/menuItems.ts`, `store/commands.ts`: `checked` and radio rows, disabled-reason tooltip.
- `src/renderer/src/App.tsx`: mode/undo/redo/mixer bindings with labels and checked state, selection yes/no subscription, empty menus dropped from the bar.
- `components/TimelineView.tsx`: `editKey` extracted from the key handler (shared by keys and menus), registers `timeline.*` handlers while mounted.
- `components/PreviewPlayer.tsx`: registers the Playback handlers (same engine calls as `TransportBar`).
- `styles.css`: `.menu-label` flex fix (check rows had the label pushed right).
- `test/commands.test.ts`: two H2a assumptions replaced (local commands may be in menus; unique per menu), one new state test.
- Docs: command map, build notes (H6), HANDOFF, CHECKLIST.

## Commits
eebe033 UI: plan task 13: menus part 1 (Edit, Trim, Timeline, Clip, View, Playback)

## Checks
- `npm run typecheck`: clean.
- `commands`, `menuItems`, `nativeMenu`, `shortcuts` tests: 28/28 pass.
- `npm run build`: ok. Full `npm test` not run (not a stage end).

## Deviations / open questions
- Rows with no existing handler are omitted and listed in the command map.
- Fullscreen "checked" not wired (flag lives in `Header`).
- `TopBar.tsx` stub still present (out of scope).
- `mkdir planning/reports` was refused unattended; this copy was made with Write instead.

## In-app checks
`t42-13-run.mjs`: 12/12 pass. Screenshots `planning/app/shots/t42-13-*.png`; `t42-13-menu-view.png` looked at by eye.

## Manual checks needed
- Split/Duplicate/Remove and Playback rows with real clips; 150/200 % zoom; macOS native menu.
