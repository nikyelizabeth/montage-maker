# Task

Status: queued
Model: sonnet
Id: UX-onboarding-6-steps-c
Release: 1.6.8
Lane: A
Size: small
Depends: UX-onboarding-6-steps-b
Owns: test/a11yKeyboard.test.tsx (or a new test/setupWizardKeyboard.test.tsx), planning/app/checks/ux-onboarding-steps-shot.mjs, planning/reports/fidelity/
Must-not-touch: native/, export pipeline, encryption/unlock logic, project data format

## Goal
Finish the two items left from UX-onboarding-6-steps-b CP4: 150% scale shots and a keyboard-only test of the 6-step flow.

## Manager decisions (already made)
- Steps, ids, Skip/Finish later behaviour and the Profile step's use of the existing SecurityDialog are final.
- The sizes 1366x768, 2560x1440, 3440x1440, Light and High contrast are already PASS; do not redo them.

## Checkpoints
1. Keyboard-only test: Tab/Shift+Tab/Enter walk all 6 steps with focus visible, Esc = Finish later, dots reachable. Done when: the new test passes (quote output).
2. 150% shots: set interface scale 150% (Look step advanced expander or settings) in the harness, shot each step, refresh the side-by-sides. Done when: harness PASS lines + shots in planning/app/shots.
3. Full `npm test` and `npm run build` once; Status: done.
