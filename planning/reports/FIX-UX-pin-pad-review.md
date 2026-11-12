# FIX-UX-pin-pad-review (1.6.9)

Agent: claude-opus
Result: done

## Journey status
Lock/login journey (PIN profile): unchanged and passing. Unlock still goes only through `security.unlock('primary', pin)`; no change to attempt counting, lockout, crypto, src/main, password flow or backup methods. Only looks, labels and the footer label changed.

## What and why
Fixes the 1 medium + 6 low differences from planning/reports/UIREVIEW-UX-pin-pad-classic-look-and-auto-enter.md.

Touched modules: renderer LockScreen (card header + PrimaryUnlock PIN entry), LoginParts (footer theme label), styles.css (login card / keypad / PIN message block + one brand-ink token next to the brand gradient tokens), tests, docs help image, docs/MAP.md (regenerated).

1. Header padlock: OS emoji 🔒 replaced by the shared `Icon name="lock"` (18 px, `aria-hidden` kept) coloured `var(--accent)`, so it follows mirage/light/HC.
2. Spacing + error: the PIN message line keeps a reserved height but only one text line (`min-height: 1.4em`, `margin-top: 0`), centred (`text-align: center`); the "Switch user / home" link loses its 8 px top margin inside the login card. Link now sits ~1 line under the keypad; "Wrong PIN." is centred on the keypad axis.
3. ✓ key: `--font-xl` (18 px, digits are 15 px), weight 800, ink `--brand-ink` (#10131a) on the fixed brand gradient in every theme (was white in light). Contrast ~6:1 on #ff4f9a and ~5.4:1 on #9b7bff (≥ 4.5:1). Same ink kept on `:active`.
4. Labels: aria-labels "Digit 1".."Digit 0", "Delete last digit", "Unlock"; tooltips "Delete the last digit (Backspace)", "Unlock with this PIN (Enter)" (both shortcuts work because the focused hidden PIN input handles Backspace and the form submits on Enter).
5. Footer theme: "Theme: Mirage" + " · Light" / " · High contrast" read from `data-theme` / `data-contrast` on `<html>` (both exist). The label now re-renders when those attributes change (`useSyncExternalStore` + MutationObserver), which is why it previously showed "Mirage" in light/HC after a theme switch.

Codex decision: `--brand-ink` is declared on `.login-screen` right under the brand gradient tokens (styles.css line ~120), outside the "login card" block in Owns, because `test/appearance.test.ts` forbids hex literals outside the token blocks. Scoped to the login screen only; no theme token changed.

## Difference table (Login.png / old look vs app after fix)
| element | board / old | app now | status |
|---|---|---|---|
| card header padlock | accent outline padlock | accent outline `Icon lock`, pink in mirage, deep pink in light, pink in HC | fixed |
| space under keypad (no error) | link ~20 px under the action | reserved one line (~20 px) then link | fixed |
| "Wrong PIN." alignment | centred body | centred under the keypad | fixed |
| ✓ glyph | bold dark "Unlock" on gradient | 18 px bold dark ✓ in all three themes | fixed |
| tooltips | "(Backspace)" / "(Enter)" hints | restored | fixed |
| aria-labels | "Delete last digit", "Unlock" | capitalised, "Digit n" | fixed |
| footer theme | "Theme: Mirage" | "Mirage · Light" / "Mirage · High contrast" / "Mirage" | fixed |
| PIN field + Unlock button | board shows a field + Unlock | classic dots + keypad, tick submits | intentional (owner 14:44 PT) |
| Private Browsing / + Add profile under card | shown on board | not shown before unlock | intentional (owner 14:15 PT) |
| "Forgot PIN?" / "Use password instead" | two links | "Sign in a different way" appears only when >1 method is set up (test profile has one) | unchanged, not in scope |
| avatar colours, tile labels | gradients per profile | app avatars | out of scope (login tiles task) |

Images read: planning/designs/concept/Login.png, fixtures/login-pin-error-mirage-1440x900.png, login-pin-empty-light-1440x900.png, login-pin-error-hc-1366x768.png, login-pin-two-light-1366x768.png.

## Tests (real output)
- `npm run typecheck`: clean (no output from tsc).
- `node --import ./test/ts-hooks.mjs --test test/a11yKeyboard.test.tsx test/pinEntry.test.ts`: tests 15, pass 15, fail 0 (new: footer theme label test; keypad test asserts the capitalised labels, the two tooltips and the lock Icon instead of the emoji).
- Full suite (`npm test` command line with `--test-reporter=dot`): first run 1 failure — `token coverage: no colour literal is left in styles.css outside the token blocks` ('#10131a' in a rule) — fixed by moving the ink to a token; re-run exit 0, 2970 dots, no failures.
- `npm run build`: ok.
- `planning/hw.ps1 check planning/app/checks/ux-login-profile-chooser.mjs` (after build): every line PASS, incl. "login fits without scrolling at 1440x900" and "at 1366x768", centring at 5 sizes, keypad/dots checks, all login-pin-{empty,two,error}-{mirage,light,hc}-{1440x900,1366x768} and login-keypad-* shots.
- `npm run docs:map:check`: stale -> `npm run docs:map` regenerated (1 line).

## Help
docs/help/settings/images/unlock-pin-keypad.png refreshed from fixtures/login-pin-two-mirage-1440x900.png (header icon and ✓ changed visibly). Text of accessibility.md unchanged (still true).

## Follow-ups
- Re-review: planning/queue/3451yh1b-UIREVIEW-FIX-UX-pin-pad-review.md (already queued).
- Not done / noted: the password profile's "Unlock" button (`.login-unlock`) still uses `--accent-fg` (white in light) on the gradient; outside this task's PIN scope. Auto-enter stays inactive (manager decision).

## Deviations
- `--brand-ink` token line added next to the brand gradient tokens (see Codex decision).
- Dirty paths on entry not committed (other tasks' shots/qa-ui results, queue deletions, CURRENT-RULES, harness edits, SIGNOFF.md, home-fidelity/onboarding fixtures).
