# Task

Status: queued
Model: sonnet
Agents: claude
Id: POLISH-v5-login-keypad
Release: visual polish v5
Lane: A
Size: small
Depends: UIREVIEW-UX-login-keypad-iphone-style-2
Owns: src/renderer/src/styles.css (login/lock/picker selectors only), src/renderer/src/components/ProfileAvatar.tsx (gradient only), planning/app/checks/ux-login-keypad.mjs, planning/app/shots/ux-login-keypad-*, planning/reports/POLISH-v5-login-keypad.md
Must-not-touch: PIN verification, limiter/lockout, security.ts, hidden-profile logic, SecretPad behaviour, baselines (except rows this task changes, manager-signed)

# Goal
Low-severity leftovers from `planning/reports/UIREVIEW-UX-login-keypad-iphone-style-2.md` (verdict PASS). Boards: `planning/mockups/login-keypad/login-keypad-{launch,pad,wrong,user}-{mirage,light}-1366x768.png`.

## Platform fit
Reuses: shared button/pill tokens, ProfileAvatar, brand lockup. Registers: nothing new. Specialised: none. Tests: harness ux-login-keypad + all-themes shots. New shared pattern: no.

## Checkpoints
1. **Keypad → pills gap** (pad board, rows below the 0 key): the gap between the bottom key row and the pills matches the board (~18 px at 1366, was ~12). Done when: the harness measures a gap of 16-20 px at 1366x768.
2. **Avatar gradient** (pad board, avatar): pink→violet diagonal like the board, through the ProfileAvatar palette, not a one-off colour. Done when: the pad shot avatar shows both hues in Mirage and Light.
3. **Picker spacing and selection colour** (launch board): clear gap between MIRAGE and "Choose a profile" (~16 px); selected tile border uses the same accent as the board (violet) or a recorded reason. Done when: the picker shot matches the board spacing and the decision is in DESIGN-DECISIONS.md.
4. **"+ Add profile" shape** (launch board, below tiles): same pill radius/style as "Sign in with username and password", or both in one row. Done when: the two secondary buttons on the picker share one shape.
5. **Username form footer** (user board, bottom): version · encrypted · theme footer as on the picker. Done when: the user-form shot shows the footer.
6. **Light boards before unlock** (launch/user light boards): the picker and username form always use the dark neutral pre-unlock look (decision from FIX-seamless-handoff-review bc4b64fa). Safest: keep it; ask the manager to confirm in SIGNOFF. Done when: the decision is recorded in DESIGN-DECISIONS.md, or the light look is built if the manager says so.
7. **Studio/Hardware lock look**: lock screen in Studio and Hardware is identical to Mirage. Decide whether the lock screen should take the theme's accent/background; record the decision. Done when: decision recorded; if changed, Studio + Hardware pad shots re-read.
8. **HC wrong-PIN contrast**: in High contrast "Wrong PIN." uses an error colour with ≥ 4.5:1 on black (or bold). Done when: the harness reports the contrast ratio ≥ 4.5 in HC.
9. **Harness hover artefact**: move the pointer off the keypad before shooting, so no key shows hover (Light key "3"). Done when: the pad-light shots show no darker key.
10. **Brand wordmark at 1920** (pad, top): inline wordmark ~11 px caps; scale it up a step at large windows if the brand rule allows. Done when: the 1920 pad shot wordmark is ≥ 13 px caps or the reason is recorded.

Run typecheck, the login tests (a11yKeyboard, loginPickerButton, lockSession, profilePrivacy), the full npm test (CSS change rule), build, and the harness; re-shoot all 7 themes; compare with the boards in a table.

## Manager decisions
- Labels "Other profiles" / "Switch user / Home" and the extra "Protected profile" line are accepted; do not change them.
- No menu row on Login (owner rule), PIN keypad stays, no Private Browsing before unlock.
