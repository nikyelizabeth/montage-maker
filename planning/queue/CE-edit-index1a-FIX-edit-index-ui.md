# Task

Status: ready
Model: opus
Agents: claude-opus
Id: FIX-CE-edit-index-ui
Release: 1.6.17
Lane: A
Size: small
Depends: UIREVIEW-CE-edit-index
Owns: src/renderer/src/components/EditIndexPanel.tsx, src/renderer/src/styles.css (edit-index-* only), src/shared/montage/editIndex.ts (only if column model needs a Length/Off display field), docs/help/video/edit-index.md, docs/help/video/images/ce-edit-index-*.png, planning/app/checks/CE-edit-index.mjs, planning/app/shots/ce-edit-index-*.png, planning/reports/FIX-CE-edit-index-ui.md, test/editIndex.test.ts
Must-not-touch: native/, planning/reports/fidelity/SIGNOFF.md, any baseline
Overlap-ok: yes
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/editIndex.test.ts; powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/CE-edit-index.mjs 1366x768

# Goal
Fix medium UIREVIEW findings for Edit index (UIREVIEW-CE-edit-index). No concept board — match help + NLE edit-list conventions + honest UI / help-behind-?.

## Findings to fix (from UIREVIEW-CE-edit-index)

### Must-fix (medium)
1. **M1 — Column headers / chip alignment.** Sort chips currently read as headers (In · Length · Scene · Lane · Source · Speed · Off) but rows are Scene · Lane · In–Out · Source · Speed · badges. Add a real sticky column header row that matches the row grid; keep sort chips as sorts (or bind sort controls to those headers) so labels and columns align. "Length" must either appear as a column or stop looking like one; "Off" must map clearly to the badge/disabled column.
2. **M2 — Dead "?" button.** Header `?` is a `<button>` with only `title` — click does nothing. Wire a real popover (shared Popover / same pattern as OnScreenKeyboard help) with the short how-to (filter, sort, click/Shift/Ctrl, arrows/Enter/Space, CSV). Honest UI + CURRENT-RULES help-behind-?.
3. **M3 — Keyboard focus on open.** Filter auto-focus steals first Arrow/Enter/Space from the listbox. Either (a) focus the listbox on open and leave Filter reachable by Tab/shortcut, or (b) keep Filter focus but document Tab-to-list in the ? popover and move initial focus to the list after the first Tab from Filter is obvious; prefer (a) for UX-10. Harness should prove listbox focus ring or that ArrowDown moves the highlight without an extra click.

### Nice-if-cheap (low — do in same pass if small)
- L1: Seed one disabled clip and one FX/marker so Off/FX/M*n* badges appear in a shot.
- L2: Optional pop-out window shot.
- L3: Include focus-visible on the list in at least one shot.
- L4: Leave shadow literal unless a token already exists.

## Done when
1. Re-shoot `ce-edit-index-{mirage,light,hc}-1366x768.png` via the existing check (extend check if needed for focus/badge seed).
2. Agent **Read** each new shot (and help images after `npm run help:shot`) and fill a difference table in `planning/reports/FIX-CE-edit-index-ui.md` (element | before finding | after | fixed).
3. `npm run typecheck` + `test/editIndex.test.ts` pass (quote output).
4. Do **not** queue a second UIREVIEW unless a blocking/major defect remains (owner review-loop cap). Manager SIGNOFF only after this fix if verdict would be PASS.

## Manager decisions (already made)
- No dedicated concept board; NLE list conventions + help are the target.
- Second UIREVIEW only for blocking/major leftovers.
- Lane A builder; panel already registered on lane-b (`8f74af702`).
