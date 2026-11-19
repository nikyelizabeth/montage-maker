## STATE (updated 2026-11-19T21:40 by claude-opus)
Last commit: (this commit) cp3 shots + L1 150 % label row + cp5 help; previous d7b93faf8 cp1/cp2/cp4 code
Done: cp1, cp2, cp3, cp4, cp5
Next action: none (task done; manager sign-off from the report and shots)
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Output: d7b93faf8 + final commit
Model: opus
Agents: claude-opus
Id: FIX-R14-fit-to-length-ui-review
Release: 1.6.16
Lane: A
Size: small
Depends: UIREVIEW-R14-fit-to-length-ui
Overlap-ok: yes (manager 12:35: 1.6.16 review fix)
Owns: src/renderer/src/components/music/FitToLengthDialog.tsx, src/renderer/src/components/music/FitToLengthDialog.css, src/renderer/src/store/fitToLength.ts, test/fitToLengthDialog.test.tsx, test/fitToLengthApply.test.ts, docs/help/music/fit-to-length.md, docs/help/music/images/fit-to-length*.png, planning/app/checks/claude-fit-to-length.mjs, planning/reports/FIX-R14-fit-to-length-ui-review.md
Must-not-touch: src/shared/music/fitToLength.ts planner rules (PATENT-CHECKLIST E), native/, any baseline, planning/reports/fidelity/SIGNOFF.md, stable checkout/data
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/fitToLengthDialog.test.tsx test/fitToLengthApply.test.ts; full npm test + npm run build before the last commit (CSS change)

# Goal
Fix the findings of `planning/reports/UIREVIEW-R14-fit-to-length-ui.md` in the "Fit to length" dialog. Review-loop cap: no second UIREVIEW follows. The manager signs off from this task's shots and report.

## Platform fit
Reuses Dialog, Button, ChoiceCards, SegmentedControl, TextField and InfoTip, plus the design tokens. Registers nothing new. Specialised: the bar strip (dialog-local). No new shared pattern.

## Checkpoints
1. **M1 card wording.** Each variation card's detail must state the result at the target. Exact: "0:40 Â· Ends exactly". Fade: "0:32 Â· fades out (song 0:40)" or equivalent wording. Silence: "0:24 Â· 8.0 s silence". Change it in `store/fitToLength.ts` (wording only, never the plan).
   - Done when: a store/dialog test asserts the fade wording shows the target length. The re-shot `fit-to-length-video-mirage-1366x768.png`, Read by you, shows the result length on every card.
2. **M2 kept-part strip.** Show bar numbers or times at least every 4 bars, the removed range of each join (shaded from `seam.out` to `seam.in` in source time), and kept parts. Make it keyboard-usable, for example as focusable bar cells: arrow keys move, Shift+arrows extend, Enter/Space toggles keep, Delete removes a kept part. Give each cell an aria-label with its bar and time. Pointer drag stays. Never a clip edge-drag, never sliders (PATENT E).
   - Done when: a dialog test adds and removes a kept part by keyboard only, and a shot with one kept part plus a shaded join range is Read in mirage, light and hc.
3. **M3 missing states.** Extend `planning/app/checks/claude-fit-to-length.mjs` to shoot these states:
   - busy ("Analysing the songâ€¦")
   - error (for example the target longer than 6 h, or a forced fit failure)
   - the disabled entry with its reason tooltip, for a non-Library clip or several songs
   - a kept part
   - a nudge button disabled at the edge
   - Playâ†’Stop (the button state, even if audio is not heard)
   - Done when: those shots exist in mirage, light and hc at 1366x768, plus mirage 150 %, and are Read by you.
4. **Low items.**
   - L1: align the segmented control with the field (same top or a shared label row).
   - L2: drop the duplicate "Target â€¦" note next to Play, or keep it only when it differs from the field.
   - L3: give "â—€ beat" / "beat â–¶" a visible button affordance (secondary/compact Button, not ghost).
   - L5: let the cards fill the row width.
   - Done when: you Read the re-shoot in all 7 themes and they show these changes.
5. **Help.** Update `docs/help/music/fit-to-length.md`: the card wording and keyboard use of the strip. Re-copy the help image with `npm run help:shot`.
   - Done when: the page matches the new shots and offline help is regenerated if the page index needs it.

## Manager decisions (from the review)
- L4 (the video path selects "8 s silence" first) is planner order. Do not re-rank in the UI, because PATENT E forbids scoring weights. M1's wording is the fix.
- L6 (the clip menu holds only "Fit to lengthâ€¦") is out of scope.
- If the strip cannot become keyboard-usable inside the dialog without a new shared control, add the keyboard cells locally. Record it in the report; do not add a library control in this task.

## Report
`planning/reports/FIX-R14-fit-to-length-ui-review.md`: a table of finding â†’ fixed / not-fixed with the reason, test output, and the shot paths you Read. Commit each checkpoint, with subjects ending in `(claude-opus)`.
