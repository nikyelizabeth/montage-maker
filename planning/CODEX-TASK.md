## STATE (updated 2026-11-07 by claude)
Last commit: see git log (UX 150% onboarding fit)
Done: CP1, CP2, CP3 (150% and default harness all PASS; npm test 2838/2839 with 1 skipped; build ok)
Next action: none; follow-up queued as 3444bbbbbbbb-UX-home-shell-150-width
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-onboarding-150-fit
Release: 1.6.8
Lane: A
Size: small
Depends: UX-onboarding-6-steps-c
Owns: src/renderer/src/components/SetupWizard.tsx, src/renderer/src/styles.css (onboarding `.onb-*` rules only), planning/app/checks/ux-onboarding-steps-shot.mjs, planning/reports/fidelity/
Must-not-touch: native/, export pipeline, encryption/unlock logic, project data format

## Goal
At 150% interface scale on a 1366x768 window the onboarding is cramped (found by the 150% shots of UX-onboarding-6-steps-c, `planning/app/shots/onboarding-1366x768-150/`):
- step 6 (Land in Hub): the action row (Back / Finish later / Finish â†’ Hub) is below the fold and the page itself scrolls; the "Your setup" table has its own inner scroll as well (two scrollbars);
- a horizontal page scrollbar appears on every step (the card/header is a few px wider than the 911 px CSS viewport).

## Manager decisions (already made)
- Steps, ids, Skip/Finish later behaviour and the Profile step's use of SecurityDialog are final; only layout changes.
- The action row stays visible at all times (sticky bottom of the card); only the step body scrolls. No feature is removed or hidden.
- The 1366x768 100%, 2560x1440, 3440x1440, Light and High-contrast results stay PASS and must not regress.

## Checkpoints
1. Find what is wider than the viewport (header, `.onb-card`, `.setup-body`) and fix it. Done when: at 150% `document.documentElement.scrollWidth <= innerWidth` on all 6 steps (harness PASS lines).
2. Pin the action row under the scrolling body so Finish is always visible; one scrollbar only. Done when: at 150% the Finish button's bounding box is inside the viewport on step 6 (harness check) and a shot shows it.
3. Re-run `ux-onboarding-steps-shot-150.mjs` and the default run; refresh shots. Typecheck and `node --import ./test/ts-hooks.mjs --test test/setupWizardKeyboard.test.tsx test/setupWizardSteps.test.ts`; full `npm test` + `npm run build` once; Status done.
