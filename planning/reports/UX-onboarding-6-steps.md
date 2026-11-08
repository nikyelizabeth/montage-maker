# UX-onboarding-6-steps
Agent: claude
Result: partial (code done, evidence moved to queue 3444bbbbb-UX-onboarding-6-steps-evidence.md)

## What
- `shared/setup.ts`: SETUP_STEPS is now welcome, make, look, profile, quick, land; added MAKE_CHOICES.
- `SetupWizard.tsx`: step 1 welcome (start mode under Advanced); step 2 Video/Music/Combined cards (Music/Combined only with musicStudio flag; not persisted - no settings field exists); step 3 real AppearanceSettings (theme previews + accents) plus High contrast, saved at once; step 4 name, app-lock via existing SecurityDialog, new-project password offer, Library protection/auto-lock in Advanced; step 5 quick rows plus Folders, Performance and Video defaults in Advanced expanders; step 6 summary, button "Finish → Hub". Apply logic unchanged. Next is "Continue".
- Tests: `test/setupWizardSteps.test.ts` (new), `test/setup.test.ts` step clamp 6 -> 5.

## Checks (real output)
- `npm run typecheck`: ok.
- setup.test + setupWizardSteps.test: 10 pass, 0 fail. (designTokens, uiLibrary, uiReachability: 33/34 before the clamp fix, then fixed.)
- `npm run build`: ok. `ux-login-onboarding-shot.mjs`: 5 PASS; the onboarding text lists "Welcome / What to make / Your look / Profile and privacy / Quick setup / Land in Hub".
- Not run: full `npm test`, per-step shots, Light/High-contrast shots, protected-profile harness check (queued).

## Decisions
Name moves to the Profile step; "Use the defaults" no longer needs a name. Look step changes appearance immediately (live preview).

## Follow-up
planning/queue/3444bbbbb-UX-onboarding-6-steps-evidence.md
