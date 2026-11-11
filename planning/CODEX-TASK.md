## STATE (updated 2026-11-10T22:30 by claude-opus)
Last commit: (this commit) FIX-UX-login-keypad-iphone-style-review
Done: 1, 2, 3, 4, 5 (✓ size + hover border), 6, 7; owner auto-unlock decision → follow-up queue/3495b1c
Next action: none — task done; review 3495b1b and auto-unlock 3495b1c queued
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-UX-login-keypad-iphone-style-review
Release: next private build (owner request 2026-11-10 17:21)
Lane: A
Size: small
Depends: UIREVIEW-UX-login-keypad-iphone-style
Owns: src/renderer/src/components/LockScreen.tsx, src/renderer/src/components/SecretPad.tsx, src/renderer/src/styles.css (lock/login/keypad/pin-dots selectors only), src/main/pickerPage.ts, src/main/pickerRole.ts, src/shared/helpTopics.ts, docs/help/settings/accessibility.md, docs/help/settings/images/, test/a11yKeyboard.test.tsx, test/loginPickerButton.test.ts, planning/app/checks/ux-login-keypad.mjs, planning/app/shots/ux-login-keypad-*, planning/reports/FIX-UX-login-keypad-iphone-style-review.md, planning/reports/fidelity/, planning/design/DESIGN-DECISIONS.md, planning/queue (the review file 3495b1b only), docs/MAP.md
Must-not-touch: native/, keyring/crypto/unlock verification logic (only presentation changes), any test/ui baseline, planning/reports/fidelity/SIGNOFF.md
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/a11yKeyboard.test.tsx test/loginPickerButton.test.ts test/lockSession.test.ts test/profilePrivacy.test.ts; full npm test before the commit (CSS change, manager rule 2026-11-10 00:50)

# Goal
Fix the medium differences found by `planning/reports/UIREVIEW-UX-login-keypad-iphone-style.md` on the login/lock keypad (owner request 2026-11-10 17:21: iPhone-style round keypad, dots shown, keypad only after a profile click). Targets: `planning/mockups/login-keypad/login-keypad-{launch,pad,wrong,user}-{mirage,light}-{1366x768,1920x1080}.png`. Presentation only: never change PIN verification, lockout, or hidden-profile rules.

## Platform fit
- Reuses: shared `<Button>`/`.login-pill`, SecretPad (also used by the Browser unlock card â€” keep both consistent), design tokens (`--focus`, `--danger`, brand gradient).
- Registers: nothing new.
- Specialised: none.
- Tests: existing a11y + picker tests; extend only if a label/structure changes.
- New shared pattern: no.

## Checkpoints
1. **Wrong-PIN message position (medium).** Move "Wrong PIN." (and other pad errors) to between the dots and the keypad, as in `login-keypad-wrong-*.png`; keep it `role="alert"`/aria-live; reserve its line height so the keypad does not jump. Done when: `ux-login-keypad-wrong-{mirage,light}-1366.png` show the message directly under the dots.
2. **Dots focus ring (medium).** The 2 px `--focus` outline around `.pin-dots` (styles.css `.pin-entry:focus-within .pin-dots`) is visible on every pad state, also after mouse use, and in Light reads as a red validation outline. Show it only for keyboard focus (e.g. `.pin-entry:has(input:focus-visible) .pin-dots`, or set a `data-kbd` flag on keydown) and keep it visible in High contrast. Done when: pad shots taken after a mouse click show no ring; a harness Tab-to-pad check shows the ring.
3. **Look-alike pills (medium).** "Choose another profile" (back to the tiles in this window) and "Switch user / Home" (leave to the picker/Home) look identical and read as synonyms. Codex decision for you: rename the first to "Back" with the arrow-free pill style, or "Other profiles", and keep "Switch user / Home"; record the choice in planning/design/DESIGN-DECISIONS.md and update help text/tests that quote the label. Done when: the two labels describe different outcomes and a11y test passes.
4. **All themes (medium).** Shoot the pad (2 digits entered) and wrong-PIN states in High contrast, Pink, Gray, Studio and Hardware at 1366x768 (extend `planning/app/checks/ux-login-keypad.mjs`). Read every shot; fix any key/digit/letter/dot/pill that is unreadable or invisible (keys are tinted from the text colour). Done when: shots exist for each theme and the report has a per-theme readable/fixed row.
5. **Lows (optional, only if cheap; otherwise list them under "Not done"):** âœ“ glyph size/weight to match the digits (mockup ~28 px bold); avatar gradient like the tile avatars; username form footer line (version Â· encrypted Â· theme) as on the picker; in-session tile lockup spacing/font to match the launch picker; "+ Add profile" corner radius consistent with the pill below.
6. **Evidence + report.** `npm run build`, then `node planning/app/checks/ux-login-keypad.mjs` (isolated MONTAGE_USER_DATA under %TEMP%); Read each mockup PNG and the matching new app shot side by side; compose `npm run fidelity:compose -- <board> <app> planning/reports/fidelity/<name>.png` for pad and wrong (mirage+light 1366); write planning/reports/FIX-UX-login-keypad-iphone-style-review.md with a table element | board | app | fixed / MISSING-with-reason. Commit with `git add -f` for planning files.
7. **Review.** Write `planning/queue/3495b1b-UIREVIEW-UX-login-keypad-iphone-style.md` (Opus, from planning/templates/UIREVIEW-TEMPLATE.md). Review-loop cap: this is the last fix round; the next review sends any remaining differences to queue-hold (visual polish v5), not another fix.

## Manager decisions (already made)
- No menu row on Login/lock (standing owner rule); mockup's menu row is not a difference.
- Brand lockup (mark + wordmark) stays on the pad even though the board shows the mark only.
- "Protected profile" line and lock icon stay (existing info).
- "Sign in a different way" appears only when a backup method exists; the harness profile has none.
- In-session lock does not get "Sign in with username and password" (would need a new picker-launch IPC path).
- No Private Browsing before unlock; hidden profiles never shown; PIN keypad stays.

## Owner decision 2026-11-10 21:25 â€” login keypad auto-unlock
The login keypad also unlocks automatically once the full PIN length is entered (same rules as the browser pad, task 3481a13c): submit through the EXISTING unlock path; wrong â†’ shake + clear, counted by the existing limiter; Enter still works; the âœ“ button is removed from the keypad's bottom row (delete key stays left of 0; the right slot stays empty or shows nothing). PIN length stored with the existing protected PIN metadata (never the PIN); legacy PINs without a stored length keep âœ“ until the next successful unlock stores the length. Tests for auto-submit, wrong PIN, lockout unchanged, legacy path.

## Owner correction 2026-11-10 21:26 (supersedes "remove the âœ“ button")
- Auto-unlock is a **setting**: Preferences â†’ Security â†’ **"Unlock automatically when the PIN is complete"** (shared switch-row pattern; default ON). One setting applies to BOTH the login keypad and the browser PIN pad.
- The **âœ“ button stays on screen regardless** of the setting (bottom-right of the keypad). With the setting OFF, the PIN is submitted only by âœ“ or Enter.
- Tests cover setting ON (auto-submit) and OFF (no auto-submit; âœ“/Enter submit), âœ“ always present.
