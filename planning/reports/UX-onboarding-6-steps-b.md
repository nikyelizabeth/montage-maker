# UX-onboarding-6-steps-b

Agent: claude
Result: partial (CP1-CP3 done; CP4 evidence done except 150% shots and the keyboard-only flow test; follow-up queued)

## Journey status
First-run onboarding (6 steps) walks end to end in the real app at 1366x768, 2560x1440 and 3440x1440, including Light and High contrast saved at once and a PIN-protected profile that the chooser and lock screen list. No regression seen.

## What changed
- `planning/app/checks/ux-onboarding-steps-shot.mjs` (new): walks all 6 steps with one shot each, picks Light then High contrast on Look and reads the saved appearance, goes back to Profile, sets a PIN through the Security dialog, finishes, relaunches and checks the chooser and lock screen. Without `MM_SHOT_SIZE` it also re-runs itself at 2560x1440 and 3440x1440 (shots in `planning/app/shots/onboarding-<size>/`).
- `src/renderer/src/styles.css`: `.setup-steps.onb-dots` step markers are now dots (past = filled dim accent, active = filled accent, future = outline) with the label beside; numbers and underline removed for the onboarding variant only.

## Commits
- 79319ea6 CP1 harness check
- 9ca1630a CP2 dots styling
- 90422aca CP3 PIN profile check
- (final commit) CP4 evidence, size loop, STATE, report

## Checks (real output)
- Harness at 1366x768, 2560x1440, 3440x1440: 28 PASS lines each, 0 FAIL (6 steps, Light saved `{"theme":"light"}`, High contrast saved `{"highContrast":true}`, "PIN lock set via dialog pin", "chooser lists the profile", "lock screen asks for the PIN").
- `npm run typecheck`: clean.
- `npm test`: tests 2838, pass 2837, fail 0, skipped 1.
- `npm run build`: ok (run after the CSS change).

## Evidence
Side-by-sides (board left, app right): `planning/reports/fidelity/onboarding-welcome.png`, `-make.png`, `-look.png` (Light), `-profile.png`, `-quick.png`, `-land.png`. Checklist: dots PASS, Back/Continue/Finish later on every step PASS, Skip visible PASS, Light and High contrast PASS; MISSING vs board: studio icon cards for Live/Image/Documents (hidden by manager decision), accent swatch row and theme previews layout on Look differ from the board's grid, no PIN field inline on Profile (uses the Security dialog by decision). Manager signs off separately.

## Not done (deferred)
- Shots at 150% scale and the keyboard-only a11y test of the whole flow: follow-up `planning/queue/3444bbbbbb-UX-onboarding-6-steps-c.md`.

## Deviations
- Used `git add -f` for files under the ignored `planning/` tree.
