## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (CP1 harness)
Done: CP1 (harness updated; 0 FAIL at 2560x1440, 3440x1440, 1366x768)
Next action: CP2 compare six onboarding shots with designs/concept/Onboarding.png and write side-by-sides in reports/fidelity.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-onboarding-visual-match-c
Release: 1.6.8
Lane: A
Size: small
Depends: UX-onboarding-visual-match
Owns: src/renderer/src/components/SetupWizard.tsx and its CSS (.onb-*), test/setupWizard*.test.ts*, planning/app/checks/ux-onboarding-steps-shot*.mjs, planning/reports/fidelity/onboarding-*
Must-not-touch: profile/encryption logic, settings keys, native/

## Goal
CP1-CP7 of UX-onboarding-visual-match are committed (8afd245c, 0ee0b334, 9916d0db, 05050f63, eb260812, d9505513, f18c0050, b65a75b7). This task finishes CP8 and the gaps. NOTE: queue file 3444f9a-UX-onboarding-visual-match-b.md repeats CP1-CP7 which are done; run this file first or treat the -b file's checkpoints 1-5 as done.

## Checkpoints (one commit each)
1. Harness: ux-onboarding-steps-shot.mjs has two stale expectations (FAIL "step 1 action row inside the viewport" because step 1 now has hero buttons and no footer; FAIL "last step has Back, Finish later, Finish" because the footer is now Back + Finish -> Hub). Update both to the new design. Done when: the check prints no FAIL at 2560x1440, 3440x1440 and 1366x768.
2. Look at the six shots (planning/app/shots/onboarding-step*.png) next to planning/designs/concept/Onboarding.png; recompose planning/reports/fidelity/onboarding-*.png side by side; fix visible mismatches. Done when: each step's side-by-side exists and the Onboarding checklist in the fidelity report has PASS or MISSING + task id, no FAIL.
3. Gaps recorded as MISSING: Live / Image / Documents studio tiles (studios do not exist), per-studio icon asset (tiles use a letter placeholder), inline PIN field on the Profile step (PIN is set through the existing App lock dialog), Music row Change / Test sound link on Quick setup, START HERE strip on Home after step 6 (not verified). Implement the ones that are cheap inside the existing architecture; list the rest in the report.
4. Run `npm test` once and `npm run build`; 150% shot via ux-onboarding-steps-shot-150.mjs.

## Manager decisions already made
- Step 1 has no footer; "Finish later" / "Use the defaults" are gone (Esc still = Finish later; Skip setup = discard).
- PIN stays behind the App lock dialog (security policy untouched).
