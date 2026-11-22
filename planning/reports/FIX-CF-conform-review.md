# FIX-CF-conform-review

Agent: Claude
Result: done
Touched: `src/renderer/src/components/ConformDialog.tsx`, `planning/app/checks/cf-conform-ui.mjs`, shots `planning/app/shots/cf-conform-{mismatch,empty,error}-*.png`

## What / why
- M1: harness now shoots the dialog for **mismatch** (real: same-name WAV, different length -> "A file with this name exists but its length differs."), **empty** (originals folder with no match -> `0 matched`, primary disabled with its tooltip), **apply error** (a second scan makes the dialog's token stale; real refusal shown in `role="alert"`). Protected: the dialog has no protected-specific chrome (apply goes through `saveChanged`; a failure surfaces through the same alert), so there is no separate state to shoot.
- M2: Quick + Advanced x Mirage, Light, High contrast at 1366x768 (mismatch frame for all six; empty for Mirage + Light; error for Mirage).
- Two real defects found by reading the crops and fixed:
  1. The apply-error alert showed the raw IPC wrapper ("Error invoking remote method 'library:conformApply': Error: ..."); now stripped (same regex as LibraryView).
  2. Primary button read "Conform 1 items"; now "Conform 1 item".
- Not changed (low, left as is): mismatch/missing/ambiguous chips share the accent colour; meaning is carried by the chip text and the danger-coloured reason, not colour alone.

## Checks (real output)
- `npm run typecheck`: clean.
- `npm run build`, then `planning/hw.ps1 check planning/app/checks/cf-conform-ui.mjs`: ALL PASS (alert now `"The conform preview is out of date. Scan again."`).
- `node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts`: tests 113, pass 113, fail 0.
- Shots Read: error-quick-mirage (before fix: raw prefix), error-advanced-mirage (after fix), mismatch-quick-light, mismatch-advanced-hc, empty-quick-mirage.

## Follow-ups
Manager may queue the re-review `UIREVIEW-CF-conform` round 2 (review-loop cap: this was the one FIX round).
