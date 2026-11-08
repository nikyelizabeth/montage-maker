# UX-onboarding-150-fit (Agent: claude)

Result: done

## What / why
At 150% scale on 1366x768 (CSS viewport 911x512) the onboarding action row fell below the fold and the page scrolled horizontally.

Changes (`src/renderer/src/styles.css`, `.onb-*` only, plus the harness):
- `.onb-card` is a shrink-only flex child (`flex: 0 1 auto; min-height: 0; box-sizing: border-box`), `.setup-body` is `flex: 1 1 auto; min-height: 120px` and the only scroller, `.onb-actions` is `flex: none`. The action row is always visible; one scrollbar (step body) only. Cards keep their content height on large screens (no stretching).
- `.onb-screen`/`.onb-head` use `box-sizing: border-box`, `overflow-x: hidden`.
- `@media (max-height: 620px)`: compact hero (zoom 0.6) so step 1 fits.
- `html:has(.onb-screen)` gets `overflow-x: hidden`: the Home shell behind the overlay is 957 px wide at 150% (`SPAN.home-avatar`), which caused the horizontal page scrollbar. That Home defect is outside this task's Owns and queued as `3444bbbbbbbb-UX-home-shell-150-width`.
- Harness `ux-onboarding-steps-shot.mjs`: per step PASS/FAIL for "no horizontal page scroll" and "action row inside the viewport" (+ offender/box diagnostics).

## Evidence
- 150% run (`ux-onboarding-steps-shot-150.mjs`): all PASS, 0 FAIL; Finish bottom 467 <= 512 on step 6, body scrolls on steps 3 and 6 only (single scrollbar).
- Default run (1366x768, 2560x1440, 3440x1440): all PASS, 0 FAIL; Light/High-contrast checks still PASS.
- `node --import ./test/ts-hooks.mjs --test test/setupWizardKeyboard.test.tsx test/setupWizardSteps.test.ts`: 3 pass, 0 fail.
- `npm run typecheck`: clean. `npm test`: tests 2839, pass 2838, fail 0, skipped 1. `npm run build`: ok.
- Shots refreshed: `planning/app/shots/onboarding-1366x768-150/`, `onboarding-*` size folders.

## Follow-ups
- `planning/queue/3444bbbbbbbb-UX-home-shell-150-width.md` (Home 957 px width at 150%).
- No fidelity SIGNOFF edit (manager owns it).
