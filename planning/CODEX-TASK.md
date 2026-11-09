## STATE (updated 2026-11-08 by claude-opus)
Last commit: (this commit) 1.6.9 FIX-UX-pin-pad-review
Done: 1, 2, 3, 4, 5, 6
Next action: none; re-review 3451yh1b-UIREVIEW-FIX-UX-pin-pad-review is queued.
Failing: none
Files in progress (uncommitted): none of this task (pre-existing dirty paths from other tasks left alone)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-UX-pin-pad-review
Release: 1.6.9
Lane: A
Size: small
Depends: UIREVIEW-UX-pin-pad-classic-look-and-auto-enter
Owns: src/renderer/src/components/LockScreen.tsx (unlock card header + PrimaryUnlock PIN entry only), src/renderer/src/components/LoginParts.tsx (footer theme label only), src/renderer/src/styles.css (login card / PIN dots / keypad / login message block only), test/a11yKeyboard.test.tsx, test/pinEntry.test.ts, planning/app/checks/ux-login-profile-chooser.mjs, planning/app/shots/fixtures/login-*, docs/help/settings/accessibility.md + docs/help/settings/images/unlock-pin-keypad.png, docs/MAP.md (regenerate only), planning/reports/FIX-UX-pin-pad-review.md, planning/reports/fidelity (login images only)
Must-not-touch: security.unlock call, attempt counting/lockout/back-off, crypto, src/main, password-profile flow, backup unlock methods, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline in test/ui/baselines

# Goal
Fix the differences found by planning/reports/UIREVIEW-UX-pin-pad-classic-look-and-auto-enter.md on the lock/login unlock card for a PIN profile. Target: planning/designs/concept/Login.png card header + the classic PIN pad (owner decisions 14:44/15:48 PT in planning/CURRENT-RULES.md). Visual-only; never change unlock behaviour.

## Platform fit
- Reuses: shared `Icon` (src/renderer/src/components/icons.tsx, name `lock` already exists), design tokens.
- Registers: nothing new.
- Specialised: none. New shared pattern: no.
- Tests: a11yKeyboard (labels), harness ux-login-profile-chooser (shots + fit).

## Manager decisions already made (reviewer)
- Medium: the header padlock must be the design-system `Icon name="lock"` in the accent colour (theme-following), not the OS emoji ðŸ”’. aria-hidden stays.
- Keep the reserved message line (no layout jump on "Wrong PIN."), but shrink it to one text line so the "Switch user / home" link sits about one line under the keypad.
- Auto-enter stays inactive (PIN length not exposed; pending manager decision in the builder report). Do not add PIN-length data.
- No Unlock button for PIN, no Private Browsing / Add profile before unlock (owner/manager decisions): do not add them.
- Footer theme label: Codex decision allowed; safest = keep the skin name but append the mode when it is not the default dark (e.g. "Mirage Â· Light", "Mirage Â· High contrast"), reading the attribute the app already sets on <html>; if no such attribute exists, leave as is and say so in the report.

## Checkpoints (one commit per validated checkpoint)
1. Header lock icon: replace the ðŸ”’ emoji at LockScreen.tsx:133 with `<Icon name="lock" />` coloured with the accent token (light/HC via their tokens). Done when: harness shot login-pin-empty-{mirage,light,hc}-1440x900 shows an outline accent padlock (Read the images), typecheck clean.
2. Spacing + error alignment: reserved message area = one line; "Wrong PIN." centred on the keypad axis (same as label/dots). Done when: login-pin-empty/error shots at 1440x900 and 1366x768 show the link ~1 line under the keypad and the error centred; harness "login fits without scrolling" PASS at both sizes.
3. âœ“ key glyph: weight/size matching the digits (bold, â‰¥ the digit size) and the same glyph colour rule in every theme (dark on gradient, as the board's "Unlock" label; check contrast â‰¥ 4.5:1 via tokens). Done when: the three keypad shots show a âœ“ at least as prominent as the digits.
4. Labels: keypad aria-labels capitalised ("Delete last digit", "Unlock", "Digit 1"); tooltips restore the shortcut hints of the old look ("Delete the last digit (Backspace)", "Unlock with this PIN (Enter)"). Update test/a11yKeyboard.test.tsx expectations if they match on these strings. Done when: `node --import ./test/ts-hooks.mjs --test test/a11yKeyboard.test.tsx test/pinEntry.test.ts` passes.
5. Footer theme label (low, see decision). Done when: light/HC shots show the mode, or the report states why not.
6. Evidence: re-run `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-login-profile-chooser.mjs` (all PASS); Read Login.png AND the new login-pin-{empty,two,error}-{mirage,light,hc}-{1440x900,1366x768}.png and login-keypad-* shots; write a difference table (element | board/old | app | fixed/MISSING-with-reason) in planning/reports/FIX-UX-pin-pad-review.md; refresh the help image if the card changed visibly (`npm run help:shot -- <shot> docs/help/settings/images/unlock-pin-keypad.png`). Full `npm test` + `npm run build` before the last commit; `npm run docs:map:check`.

## Differences to fix (from the review)
| element | board / old | app now | severity |
|---|---|---|---|
| card header padlock | accent outline padlock | orange OS emoji ðŸ”’ in all themes | medium |
| space under keypad (no error) | link ~20 px under the action | ~50 px empty band | low |
| "Wrong PIN." alignment | centred body | left-aligned | low |
| âœ“ glyph | bold dark "Unlock" on gradient | thin ~14 px âœ“, dark in mirage/hc, white in light | low |
| tooltips | "(Backspace)" / "(Enter)" hints | hints dropped | low |
| aria-labels | "Delete last digit", "Unlock" | lower case | low |
| footer theme | â€” | "Theme: Mirage" in light/HC | low |

## After this task
A new independent review `planning/queue/3451yh1b-UIREVIEW-FIX-UX-pin-pad-review.md` must follow it (already queued by the reviewer; if missing, create it from planning/templates/UIREVIEW-TEMPLATE.md).
