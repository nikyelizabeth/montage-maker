# MX5c1a-FIX-MX5c-strip-slots-dialog-scroll
Agent: claude-opus
Result: partial (code + unit tests done; harness shots and the visual self-review blocked: electron.exe missing in this worktree)

Journey status: song mixing (mixer strip → Effects on <track>) unchanged in behaviour apart from the fixes below; no journey stage regressed (full npm test 0 fail).

## What / why
Fixes for planning/reports/UIREVIEW-MX5c-strip-insert-send-slots-ui.md in the strip effects dialog (StripSlotsDialog) and the strip chips. Touched modules: renderer music components (InsertStrip.tsx, insertStrip.css), test/stripSlots.test.tsx, the check script. No model/command/IPC change; shared Dialog untouched.

1. **Pinned header/footer** — insertStrip.css: `.ui-dialog:has(> .ui-dialog-body > .strip-slots) > .ui-dialog-body { flex: 1 1 auto; min-height: 0; overflow-y: auto }`, head/actions `flex: none` (same per-dialog pattern as `.midi-learn-dialog`). Only the body scrolls; Plugins… and Close stay in the dialog's footer.
2. **Refusal line visible** — `strip-slots-refused` now renders first in the dialog body (above Inserts), so with an editor open it is no longer pushed below the editor and the Sends (see the risk note below for a scrolled body).
3. **Initial focus** — new exported `stripSlotsFocusTarget(body, insertId)`: from a chip → the opened insert's name button (`insert-open`, its row carries `data-insert-id`); from the empty row / "+n" / Ctrl K → `+ Insert`; full chain → first insert. Applied in a StripSlotsDialog effect that runs after the Dialog's first-focus effect; a send focus is left to SendRow (unchanged). The Section toggle no longer starts focused.
4. **Chip focus ring** — `.mx-chip-hit:focus-visible` uses an inset ring (`outline-offset: -2px`, radius 3px) so the 14/16 px row's `overflow: hidden` cannot clip it; cap and send-bar rings unchanged.

Codex decision (refusal placement): top of the body rather than "next to the refusing section", because refusals come from the Sends section, which is below the editor; the top is the one place reachable without knowing which section refused. Risk: when the user has scrolled down to Sends, the line at the top is out of view. It is `role="status"`, so screen readers announce it; the visual follow-up (3499v03a) checks the scrolled case and, if needed, scrolls the line into view.

## Commits
- (this commit) MX5c1a strip effects dialog fixes cp1-cp4 code + tests + check script + report

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/stripSlots.test.tsx`: tests 7, pass 7, fail 0 (new: "focus on open: the clicked insert from a chip, "+ Insert" from the empty row or the dialog top, never the Section toggle"; "a refused send shows its reason at the top of the body, before the Inserts section").
- `npm run typecheck`: ok (no output).
- `npm test` (full, CSS change rule): tests 4756, pass 4750, fail 0, cancelled 0, skipped 6.
- `npm run build`: ok.
- `npm run docs:map:check`: was stale → `npm run docs:map` regenerated (2071 inventoried files), committed.

## In-app checks
- `planning/app/checks/uireview-mx5c.mjs` extended: refusal injected with the compressor editor open (`out.refusal.onScreen` + `dialog-refusal-mirage` shot), chip focus ring in mirage/light/hc (`chipRing-*` + `chipring-*` shots), chip-open focus (`chipFocusOnOpen`).
- Run: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-mx5c.mjs` → **blocked**:
  `Error: spawn C:\Users\nickh\Projects\montage-maker\node_modules\electron\dist\electron.exe ENOENT before the app was ready on port 9386.`
  This worktree's node_modules/electron has no dist/ either (the binary download did not run after the electron 45.3.2 refresh in 7d9f00f5f). `npm rebuild electron` was refused in this session; `npm install` reports "up to date in 2s" and does not fetch it. Same blocker as MX5a (follow-up 3499v02a, itself logged blocked). Note: fresh.mjs falls back to the main checkout's electron path when the worktree has none; nothing existed there, nothing was started or written in the main checkout, but the fallback should be removed (manager item).
- So the done-when items needing shots (cp1 `close.visible`/`plugins.visible` at 100/125/150 %, cp2 shot, cp4 ring shots, cp5 fidelity table) are NOT verified. No screenshots taken; no fidelity claim made.

## Fidelity / self-review table
Not done (no shots possible). Moved to 3499v03a.

## Manager
- Restore the Electron binary in lane A (`npm rebuild electron`, or `node node_modules/electron/install.js`); both 3499v02a and 3499v03a need it.

## Follow-ups
- planning/queue/3499v03a-MX5c1a2-strip-slots-harness-selfreview.md (run the extended check, Read shots, fidelity table, fix anything the shots show).

## Deviations
- One commit for cp1-cp4 instead of one per checkpoint: cp1 and cp4's done-when are harness-only, so no checkpoint could be committed "passing its done-when" separately; the code is validated by unit tests + full suite.
