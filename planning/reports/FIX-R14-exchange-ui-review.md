# FIX-R14-exchange-ui-review — Save exchange package dialog fixes
Agent: claude-opus
Result: done
Journey status: Music Studio → stem exchange (save + open + one undo) still passes end to end (harness 17/17 in mirage, light, hc and mirage 150 %).

## What and why
Fixes the UIREVIEW-R14-exchange-ui findings (planning/reports/UIREVIEW-R14-exchange-ui.md). Touched modules: renderer music component `ExchangeSaveDialog.tsx`, renderer store `exchangeImport.ts` (message only), help page + offline help regen, harness check. No IPC, package-format or shared Dialog change.

| # | Finding | Fix |
|---|---|---|
| 1 (medium) | Focus lost + Esc ignored while saving | `ExchangeSaveDialog`: ref on the progress Cancel button, focused in an effect when the phase becomes `saving` (the reused Dialog instance kept its original opener, so final focus return is unchanged). Esc: a local `display: contents` wrapper handles Escape → `cancelExchangeSave` (the Dialog stays non-dismissible so a stray backdrop click never cancels a long save). Tab stays trapped because focus is back inside the dialog box. |
| 2 (medium) | Protected hint paragraph | Paragraph removed. Shared `InfoTip` ("i") next to the Stem format control; text from `exchangeTipText(isProtected)`: protected → encrypted, opens only in Montage Mirage with this project unlocked, stems WAV; always points to Help › Music Video › Stem exchange. A short "Encrypted package" status label stays visible for protected projects. FLAC-disabled tooltip unchanged. |
| 3 (low) | Ragged segment alignment | Two-column grid (`max-content auto`, token gaps), labels in column 1 using the shared `ui-segmented-label` class; checkbox spans both columns. Both segments now start at the same x (harness: [633,633] at 100 %, [635,635] at 150 %). |
| 6 (low) | Opened message grammar | New pure `exchangeOpenedMessage()`: `Opened "<title>": …`, fallback `Opened the exchange package: …`. |
| optional | Link to help | The same InfoTip names the help page (InfoTip has no link support; text pointer instead). Help page shots + text (Esc, the i button) updated, offline help regenerated. |

Codex decision: the InfoTip sits after the Stem format segments, not in the dialog head. In the head it was the dialog's first focusable item, so the Dialog's focus-on-open focused it and the tooltip popped open over the form every time (seen in the first mirage shot). Harness now asserts no tooltip is open on dialog open.

## Tests (real output)
- `npm run typecheck`: exit 0.
- `node --import ./test/ts-hooks.mjs --test test/exchangeImport.test.ts test/exchange.test.ts test/exchangeIpc.test.ts`: tests 16, pass 16, fail 0 (new: opened-message, InfoTip text).
- `test/offlineHelp.test.ts` + exchangeImport: 8/8.
- `npm test` (full): tests 6072, pass 6062, fail 0, skipped 10.
- `npm run build`: ok. `npm run lint:boundaries`: ratchet ok (only pre-existing warnings). `npm run docs:map` regenerated (1 line).

## In-app (planning/hw.ps1 check planning/app/checks/exchange-ui.mjs)
mirage 17/17, light 17/17, hc 17/17, mirage 1.5 17/17. New checks: InfoTip present + no hint paragraph; segments same x; no tooltip open on dialog open; InfoTip text; focus on `exchange-cancel` while saving; Esc while saving → back to the choices, no package folder, scratch dir empty; opened message quotes the title.

Shots read: `exchange-save-mirage-150-1366x768.png` (aligned segments, i next to FLAC), `exchange-info-light-1366x768.png` (tip open below the control), `exchange-progress-hc-1366x768.png` and `exchange-progress-mirage-1366x768.png` (focus ring on Cancel). Progress-during-real-save shots are now `exchange-progress-run-<tag>.png`.

Comparison against the review table: #1 fixed (ring visible on Cancel), #2 fixed (no paragraph; protected text verified by unit test — the harness project is not protected), #3 fixed, #6 fixed. #4 (label size mix) unchanged: labels keep the shared segmented-label style. #5, #7, #8, #9, #10 out of scope per Manager decisions.

## Not done / follow-ups
- No new UIREVIEW (review-loop cap). No follow-up queue file needed.
- Dirty on entry and not committed (not this task's): planning/app/checks/ux-export-versions.mjs, planning/app/shots/fx-editors-* shots, deleted planning/ALERT-A-stray-renderer-music-folder.md.
