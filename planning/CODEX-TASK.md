## STATE (updated 2026-11-07 by claude)
Last commit: (this commit) 1.6.8 UX: profile chooser wordmark hero, selected tile accent border, "Protected" label (CP1)
Done: CP1 (a11yKeyboard 7/7, typecheck clean, build OK, ux-login-onboarding-shot 5 PASS, login.png checked)
Next action: CP2 unlock card under selected tile (LockScreen.tsx is a separate PIN keypad screen; combining is the work), then CP3, CP4 (follow-up 3444bbbb queued)
Failing: none
Files in progress (uncommitted): none

Status: ready
Model: sonnet
Id: UX-fidelity-login-onboarding
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-fidelity-home-b
Owns: src/renderer/src/components/HomePage.tsx, LockScreen.tsx, SetupWizard.tsx, styles for them, test/ (their tests), planning/app/checks/ux-login-onboarding-shot.mjs
Must-not-touch: security/unlock logic (src/main security, keyring), native/, export pipeline, project format

# Goal
Bring the profile chooser, unlock and first-run setup visuals toward planning/designs/concept/Login.png and Onboarding.png. Visual only: no change to unlock, retry, PIN or profile behaviour. Never fake data (profile kinds shown only when real; "Private Browsing" wording, never "incognito").

## Checkpoints
1. Chooser: logo/wordmark hero, avatar tiles with real profile initials and real "Protected"/"No saved data" labels, selected tile accent border. Done when: test/ui Home tests (focus, axe) still pass + shot via `ux-login-onboarding-shot.mjs` (login.png).
2. Unlock card under the selected tile (title, PIN or password field, Unlock button, "Forgot PIN?"/"Use password instead" only if those flows exist today). Done when: Unlock axe/keyboard test passes + lockscreen.png shot.
3. Onboarding dialog layout toward Onboarding.png using shared Dialog/Button/tokens. Done when: shot onboarding.png, ProfileDialog/NamePrompt tests pass.
4. `npm run qa:ui` control scan clean, typecheck, full `npm test` and build once before the last commit; update planning/reports/UX-fidelity-home.md difference list.

## Manager decisions
- Existing flows are kept as they are; only layout, tokens and shared components change.
- Elements with no real backing (e.g. a "Forgot PIN?" that does not exist) are omitted and listed as differences.
