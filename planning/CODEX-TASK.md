## STATE (updated 2026-11-18 by claude-opus)
Last commit: (this commit) 1.6.16 music: FIX-R14-exchange-ui-review
Done: 1, 2, 3, 4, 5 (text pointer + help shots), 6
Next action: none — task done; no new UIREVIEW (review-loop cap).
Failing: none
Files in progress (uncommitted): none of this task's

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-R14-exchange-ui-review
Release: 1.6.16
Lane: A
Size: small
Depends: UIREVIEW-R14-exchange-ui
Overlap-ok: yes (manager 18:40: 1.6.16)
Owns: src/main/exchange*, src/main/**/exchangeIpc*, src/preload/index.ts (exchange bridge only), src/shared/commands.ts (exchange commands only), src/renderer/src/**/Exchange*, src/renderer/src/**/exchange*, test/**/exchange*, docs/help/music-video/stem-exchange.md, docs/help/COVERAGE.md (stem exchange row), docs/help/OFFLINE-INDEX.md (mv-stems row), docs/help/music-video/README.md (stem exchange row), src/shared/offlineHelpPages.generated.ts, planning/app/checks/exchange*, planning/reports/FIX-R14-exchange-ui-review.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue-b; planning/queue-c; planning/queue-hold; src/renderer/src/ui/Dialog.tsx (shared; fix locally in the exchange dialog); MMENC2 format (src/main/chunked.ts); package format in src/shared/exchange.ts; planning/reports/fidelity/SIGNOFF.md; baselines
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/exchange*.test.ts; harness exchange-ui.mjs mirage + light + hc + mirage 150 (re-shoot, Read the images)
Placed-from: UIREVIEW-R14-exchange-ui (claude-opus)

# Goal
Fix the UI review findings for Save/Open exchange package (planning/reports/UIREVIEW-R14-exchange-ui.md). Keep the change small and limited to the exchange dialog and messages. No change to the package format or IPC behaviour.

## Platform fit
- Reuses: shared Dialog, Button, SegmentedControl, Checkbox, ProgressBar, InfoTip (the same one FIX-R14-analysis-NF6 used), tokens.
- Registers: nothing new.
- Specialised: nothing.
- New shared pattern? No. Fix focus locally; don't change the shared Dialog.

## Checkpoints
1. **#1 medium, keyboard while saving.** When the progress view appears, focus moves to its Cancel button (for example with a ref and focus in an effect on the phase change, or by keying the Dialog so it remounts). Esc in the progress view cancels the save: make it dismissible with `onClose=cancelExchangeSave`, or add a local key handler. Tab stays inside the dialog. Done when the harness check (extend `planning/app/checks/exchange-ui.mjs`) asserts `document.activeElement` is the `exchange-cancel` button during progress, and that pressing Escape during progress leaves no package folder and returns to the choices view or closes the dialog. Re-shoot `exchange-progress-*` and Read it: a focus ring is visible on Cancel.
2. **#2 medium, protected hint paragraph.** Replace the `ui-hint` sentence with an InfoTip "?" next to the Stem format control or in the dialog head. The tooltip/popover text explains that the package is encrypted, opens only in Montage Mirage with this project unlocked, and that stems are WAV. A short non-paragraph status such as "Encrypted package" may stay visible. Done when the code has no paragraph and a test or harness run with a protected project (or a unit render check) shows the InfoTip. The FLAC-disabled tooltip stays.
3. **#3 low, alignment.** The "Stem format" and "Bit depth" segments start at the same x: a two-column grid with labels in column 1, using tokens and no raw sizes. Done when the re-shot `exchange-save-mirage` and `exchange-save-mirage-150` shots show aligned segments (Read them).
4. **#6 low, opened message.** Quote the package title (`Opened "<title>": â€¦`), and fall back to "Opened the exchange package: â€¦" when there is none. Done when the exchangeImport test asserts the message.
5. **Optional, low.** Add an InfoTip/"?" that links to `docs/help/music-video/stem-exchange.md` (it can be the same InfoTip as #2 when not protected). Update the help page shot if the dialog looks different.
6. Re-shoot mirage, light, hc and mirage 150 (`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/exchange-ui.mjs <theme> [dpr]` after `npm run build`), Read the save and progress shots, and compare them against the review table in the report. Commit with the report `planning/reports/FIX-R14-exchange-ui-review.md` (git add -f). Review-loop cap: no new UIREVIEW after this fix.

## Manager decisions (made by the reviewer)
- Don't edit the shared `Dialog.tsx`. Fix the focus loss in `ExchangeSaveDialog` (a `key` on the progress Dialog or a ref focus). This avoids changing every dialog.
- Esc during the save = Cancel (same as the Cancel button). Cancelling never leaves a partial package (already covered by exchangeIpc tests).
- Not in this fix (recorded in the review only): the saved message showing the folder (#5, neighbours don't either), the stem job's "Rendering the mix" stage text (#7, shared `src/main/audioRender.ts`), Activity crowding the arrangement (#8, existing music-jobs behaviour), duplicate track names on re-import (#9), Studio/Hardware skins looking like Mirage (#10, app-wide).

## Binding rules (every task)
- Read docs/MAP.md and the README/contracts of the modules you touch before changing code. Keep Owns narrow. Reuse the shared registries and tokens.
- Commit after the tests pass, with the subject "1.6.16 music: FIX-R14-exchange-ui-review ... (<Agent>)".
