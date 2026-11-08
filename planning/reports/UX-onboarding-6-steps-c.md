# UX-onboarding-6-steps-c

Agent: claude
Result: done (with one layout defect found at 150% and queued as `planning/queue/3444bbbbbbb-UX-onboarding-150-fit.md`)

## Journey status
First-run onboarding walks end to end with the keyboard alone (Tab / Shift+Tab / Enter through all 6 steps, Esc = Finish later) and at 150% interface scale in the real app (all harness PASS). No journey regressed. At 150% on 1366x768 the layout is cramped (see Follow-ups).

## What changed
- `test/setupWizardKeyboard.test.tsx` (new, commit 9fd75ce9): renders `SetupWizard` in jsdom; Tabs to Continue and presses Enter through the 6 steps (labels in order), Shift+Tabs to Back, Enter on a step dot returns to step 1, all 6 dots are in the tab order, Esc saves `status: started` and closes.
- `planning/app/checks/ux-onboarding-steps-shot.mjs`: `MM_SHOT_SCALE` (zoom via `window.api.setZoom`, shots in `planning/app/shots/onboarding-1366x768-150/`).
- `planning/app/checks/ux-onboarding-steps-shot-150.mjs` (new): wrapper that runs it at 1.5.

## Tests
- `node --import ./test/ts-hooks.mjs --test test/setupWizardKeyboard.test.tsx`: `ℹ pass 1  ℹ fail 0`.
- `npm run typecheck`: clean.
- `npm test`: `ℹ tests 2839  ℹ pass 2838  ℹ fail 0  ℹ skipped 1`.
- `npm run build`: ok.
- Harness (hw.ps1 check ux-onboarding-steps-shot-150.mjs): every line PASS, 0 FAIL, including `window zoomed {"innerWidth":911,"scale":1.5}`, the 6 steps + shots, PIN profile via dialog, chooser and lock screen.

## Notes / deviations
- Interface scale only applies on Apply in the wizard, so the harness zooms the window directly with `window.api.setZoom(1.5)` (same call App makes); the visual result is the same as choosing 150%.
- "Focus visible" in the keyboard test is checked as focus position only (jsdom has no rendering); the global `:focus-visible` rule is already covered by `a11yKeyboard.test.tsx`.
- The side-by-side PNGs in `planning/reports/fidelity/` were not refreshed: no generator exists in the repo and the 150% shots are not board-comparable; the raw shots are in `planning/app/shots/onboarding-1366x768-150/`. Not a sign-off input.

## Follow-ups
- `planning/queue/3444bbbbbbb-UX-onboarding-150-fit.md`: at 150%, step 6's Finish row is below the fold (page and the "Your setup" table both scroll) and a horizontal page scrollbar shows on every step.
