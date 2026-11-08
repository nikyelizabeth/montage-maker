## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (1.6.9 UX: login centring + PIN keypad)
Done: CP1 centring, CP2 keypad, CP3 shots + report + npm test/build
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-login-centering-and-pin-keypad
Release: 1.6.9
Lane: A
Size: small
Depends: none
Owns: src/renderer/src/components/LockScreen.tsx, LoginTiles.tsx, LoginParts.tsx, HomePage.tsx (login layout only), the login/lock CSS block (styles.css ~1677-2110: .lock-screen, .lock-box, .login-*, .keypad), tests for them
Must-not-touch: PIN/password verification, crypto, registry format, hidden-profile handling, auto-lock, src/main, profiles IPC

# Goal
Owner 2026-11-08 14:44 PT:
1. "On a long (tall) screen the profile buttons and the login card don't centre themselves when the window is stretched vertically." Make the lock/login screen content (logo + wordmark + "Choose a profile" + tiles + unlock card + footer actions) one column that is centred BOTH horizontally and vertically in the window at any height (e.g. full-height flex column with `justify-content: center`, footer pinned to the bottom, `min-height: 100dvh`, scroll only when the window is shorter than the content). Check 1366x768, 1440x900, 1920x1080, 1080x1920 (portrait), 1440x2000 (very tall), and 150 % scale.
2. "The keypad should stay for PINs." The on-screen PIN keypad was replaced by a plain field in UX-login-onboarding-fidelity-rebuild (cf9c6545; old `.keypad` CSS still at styles.css ~2092). Bring it back under the PIN field when the profile's lock method is a PIN: a 3x4 grid 1-9, then backspace (âŒ«), 0, and Unlock/Enter (âœ“), styled like the login card (rounded keys, tokens only, accent on âœ“), keys â‰¥ 44 px, each a real button with an aria-label ("digit 1" â€¦ "delete last digit"), works with mouse/touch, and typing on the physical keyboard still works in the field. Digits go into the same field the existing unlock code reads â€” do NOT add a second verification path. For password profiles show no keypad (the "Use password instead" path stays a field). Look at git history (`git show cf9c6545^:src/renderer/src/components/LockScreen.tsx`) for the old keypad behaviour to reuse.

Reading rule: Grep plus offset/limit; never Read styles.css or TimelineView.tsx whole.

## Checkpoints
1. Vertical centring + tests (layout container renders; a check script measures that the tile row + card are centred within Â±8 px of the window's vertical centre at 1440x2000 and 1920x1080).
2. PIN keypad + tests (digit presses fill the field, âŒ« deletes, âœ“ submits through the existing handler, keypad absent for password profiles, a11y keyboard test passes).
3. Shots mirage/light/hc at 1440x900 and 1440x2000 via planning/app/checks/ux-login-profile-chooser.mjs (extend it); `npm run fidelity:compose -- planning/designs/concept/Login.png <shot> planning/reports/fidelity/login.png`; `git add -f`. `npm test`, `npm run build`. Report planning/reports/UX-login-centering-and-pin-keypad.md.
