# UX-login-centering-and-pin-keypad

Agent: Claude
Result: done

## What / why
Owner 2026-11-08 14:44 PT: the login column must centre vertically at any window height, and the PIN keypad stays.

- `styles.css` `.lock-screen.login-screen`: grid rows `minmax(0,1fr) auto auto minmax(max-content,1fr)`; `.login-top` row 2, `.login-card` row 3, `.login-footer` row 4 (home page variant: 3 rows). Content (logo, "Choose a profile", tiles, card) sits in the middle, footer in the bottom row; scrolls only when the content is taller than the window.
- `LockScreen.tsx` `PrimaryUnlock`: keypad (3x4: 1-9, delete, 0, enter) shown only for PIN profiles under the PIN field. Keys write into the same field state; enter calls the same `trySubmit` as the form, which calls the existing `security.unlock('primary', pin)`. No second verification path. Keys are real buttons with aria-labels ("digit 1", "delete last digit", "unlock"), 48 px high, tokens only, brand gradient on enter. Physical keyboard typing in the field is unchanged. Password profiles show no keypad.
- `.keypad` CSS rewritten (rounded keys instead of circles).

## Tests (real output)
- `npm run typecheck`: clean.
- `test/a11yKeyboard.test.tsx` (new test "Unlock keypad ..."): 10/10 pass (digits fill field, delete, enter -> `unlock('primary','1234')`, absent for password, axe clean).
- `npm test`: tests 2945, pass 2944, fail 0, skipped 1.
- `npm run build`: ok.
- Harness `planning/app/checks/ux-login-profile-chooser.mjs` (extended), all PASS:
  - centred within 0 px at 1440x2000, 1920x1080, 1080x1920 (no scroll);
  - 1440x900 and 1366x768: content (with keypad) is taller than the window, so it scrolls (allowed by the task);
  - keypad: 12 keys, min 48 px, digits fill field, delete removes one.
- Not run: 150 % scale shot (the existing scale-150 harness was not extended).

## Screenshots
`planning/app/shots/fixtures/login-centering-{mirage,light,hc}-1440x2000.png`, `login-keypad-{mirage,light,hc}-1440x900.png`; side-by-side `planning/reports/fidelity/login.png`.

## Notes
- The keypad makes the card taller than 900 px viewports, so at 1440x900 and 1366x768 the screen scrolls slightly. Not done: a compact keypad variant for short windows.
- No help-page text change: the keypad restores earlier behaviour and no help page mentions it as new. Not done: help page screenshot refresh.
- `git status` was not clean on entry (planning/app/shots baselines and planning docs modified by earlier runs); those were not committed.
