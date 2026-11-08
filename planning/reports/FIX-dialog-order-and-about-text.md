# FIX-dialog-order-and-about-text
Agent: claude
Result: done

## What
1. Button order, primary right-most: UnsavedDialog (Cancel · Don't save · Save), ConvertView confirm (Back · Start), LibraryView prompt (Cancel · OK), SmartPanel (Close · Accept all · Accept ticked). Other Dialog callers already had primary last; the shared Dialog footer only renders children, so no change in Dialog.tsx.
2. UnsavedDialog: Cancel has autoFocus (safest button). Danger dialogs already focus Cancel. New test in test/a11yKeyboard.test.tsx.
3. About and updates: the code-signing paragraph and the "Checks read the public release page..." paragraph now sit, text unchanged, in one `<details>` "How updates are checked" (native disclosure, keyboard and screen-reader reachable). Rows, buttons, auto-check checkbox and Licences disclosure stay visible.

## Checks
- `npm run typecheck`: clean.
- test/a11yKeyboard.test.tsx: 9 pass, 0 fail. test/updateInstall.test.ts: 14 pass.
- `npm test`: 2912 tests, 2911 pass, 0 fail (1 not pass = skipped/todo).
- `npm run build`: ok.
- Harness ux-dialog-fidelity-shots.mjs run after the build (first run was on a stale build and was discarded); 9 side-by-sides recomposed in planning/reports/fidelity/dialogs-{discard,protect,about}-{mirage,light,hc}.png. Viewed discard-mirage (Cancel focused, Save right-most) and about-mirage (details collapsed).

## Deviations
None. Not done: nothing.
