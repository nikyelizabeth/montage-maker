## STATE (updated 2026-11-07 by claude)
Last commit: 79319ea6 onboarding 6-step harness check (CP2 commit follows)
Done: CP1 (ux-onboarding-steps-shot.mjs, all PASS); CP2 (filled/active/past dots, labels beside, Back/Continue/Finish later on every step; build ok, shot PASS)
Next action: CP3 PIN-protected profile check via SecurityDialog + lock screen lists it, then CP4 evidence (fidelity side-by-sides, sizes, keyboard a11y, full npm test + build).
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-onboarding-6-steps-b
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-onboarding-6-steps (CP1-CP4 code committed)
Owns: src/renderer/src/components/SetupWizard.tsx, src/renderer/src/styles.css (onb-* / setup-* rules), planning/app/checks/ux-onboarding-steps-shot.mjs, test/setupWizardSteps.test.ts, planning/reports/fidelity/
Must-not-touch: native/, export pipeline, encryption/unlock logic, project data format

## Goal
The 6-step onboarding (welcome, make, look, profile, quick, land) is built and committed. Finish the evidence and visual polish of FIDELITY-GATE "Onboarding".

## Manager decisions (already made)
- Steps, ids and mapping are final (see shared/setup.ts SETUP_STEPS); old bodies live in `<details className="onb-adv">` expanders.
- Step 2 choice is not persisted (no settings field exists). Music/Combined cards show only with FLAGS.musicStudio; Live/Image/Documents stay hidden.
- Look step saves appearance at once (live preview) via AppearanceSettings; High contrast checkbox included.
- Name is saved when leaving the Profile step; "Use the defaults" (step 1) no longer requires a name.

## Checkpoints
1. Harness check `ux-onboarding-steps-shot.mjs`: walks all 6 steps, one shot each; on Look picks Light then High contrast and checks the saved appearance. Done when: PASS lines + shots in planning/app/shots.
2. Dots styling to the board (filled/active/past dots with labels under or beside), Back/Continue on every step, Finish later in every footer. Done when: shot matches Onboarding.png side by side.
3. Profile step: harness creates a PIN-protected profile via the existing SecurityDialog and the lock screen lists it. Done when: PASS.
4. Evidence: planning/reports/fidelity/onboarding-<step>.png side-by-side, checklist PASS/MISSING, shots at 1366x768, 2560x1440, 3440x1440, 150%, Light and High contrast; keyboard-only a11y test of the flow; full `npm test` and `npm run build`. Status: done (manager signs off separately).
