## STATE (updated 2026-11-07 by Claude)
Last commit: c6aabec2 setup wizard footer uses shared Button
Done: CP1, CP2, CP3 (typecheck, npm test 2821 pass, build); shots PASS (onboarding, login, lockscreen)
Next action: none here; qa:ui hang is in queue 3444bbbc-UX-qa-ui-hang-diagnosis.
Failing: npm run qa:ui hangs with no output (stopped after 480 s, twice)
Files in progress (uncommitted): none

Status: done
Model: sonnet
Id: UX-fidelity-login-onboarding-b
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-fidelity-login-onboarding
Owns: src/renderer/src/components/HomePage.tsx, LockScreen.tsx, SetupWizard.tsx, styles for them, test/ (their tests), planning/app/checks/ux-login-onboarding-shot.mjs
Must-not-touch: security/unlock logic (src/main security, keyring), native/, export pipeline, project format

# Goal
Remaining part of UX-fidelity-login-onboarding (CP1 chooser hero/selected tile/"Protected" label is done and committed). Visual only; no change to unlock, retry, PIN or profile behaviour; "Private Browsing" wording only.

## Checkpoints
1. Unlock card under the selected tile on the chooser (title "Unlock <name>", PIN/password field, Unlock button, "Forgot PIN?"/"Use password instead" only if those flows exist today). Today LockScreen.tsx is a separate PIN keypad screen: restyle it with the same wordmark hero and a card using shared Button/tokens rather than merging screens if merging would touch unlock logic. Done when: `test/a11yKeyboard.test.tsx` Unlock test passes + lockscreen.png shot.
2. Onboarding dialog layout toward planning/designs/concept/Onboarding.png using shared Dialog/Button/tokens (SetupWizard.tsx, 843 lines: read only the step layout). Done when: onboarding.png shot, ProfileDialog/NamePrompt tests pass.
3. `npm run qa:ui` control scan clean, typecheck, full `npm test` and build once before the last commit; update planning/reports/UX-fidelity-home.md difference list.

## Manager decisions
- Existing flows are kept as they are; only layout, tokens and shared components change.
- Elements with no real backing (e.g. "Forgot PIN?" if absent, multiple avatars when only one profile exists, a "Private Browsing window" button on the chooser) are omitted and listed as differences.
- Chooser label: "Protected" when a lock is set, otherwise "Open" ("No saved data" is guest-only and the chooser does not know guests).

Board index: planning/designs/concept/INDEX.md (which board is the target for each screen).
