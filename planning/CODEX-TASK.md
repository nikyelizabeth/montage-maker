## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (UX-music-studio-bar-qa-baselines)
Done: cp1 shots + overflow check, cp2 meter at playing level, cp3 qa:ui + baselines + npm test + build, cp4 report
Next action: none; task done (other baselines belong to 3495zcb)
Failing: none
Files in progress (uncommitted): none of mine

# Task

Status: done
Model: sonnet
Id: UX-music-studio-bar-qa-baselines
Release: 1.6.9
Lane: A
Size: medium
Depends: UX-music-studio-bar-transport-to-mainv3
Owns: src/renderer Header studio bar + music TransportBar CSS only for fixes found here, test/ui/baselines (only rows changed by the restyle), planning/reports, planning/reports/fidelity, planning/app/checks
Must-not-touch: native/ audio code, transport timing logic, project format, the File/Edit menu row

# Goal
Finish the validation of UX-music-studio-bar-transport-to-mainv3 (cp1-2 built and committed; see planning/reports/UX-music-studio-bar-transport-to-mainv3.md).

## Checkpoints
1. Shots at 1366x768 (`MM_SHOT_SIZE=1366x768` with planning/app/checks/ux-music-bar-shot.mjs), light and high-contrast themes, and the Video and Combined studio bars. Fix overflow at 1366 (the pill + tabs + title + Arrange/Mix/Edit + Search + AI must fit). Done when each shot is read and has no clipping.
2. Meter strip: make the output meter a compact bar-style colourful strip closer to MainV3 (tealâ†’amberâ†’purple tokens already used), keep the real dB readout. Done when the shot shows the strip at a playing level (use the null device test tone if available).
3. `npm run qa:ui -- --matrix=pr --only=1366x768@100` and `--only=1920x1080@150` (background + `node planning/app/wait-qa-ui.mjs`), refresh only music/video/combined rows changed by this restyle with stated cause, then `node planning/app/restore-baselines.mjs`; `npm test`; `npm run build`. Done when output is quoted in the report.
4. Update the report table (board element â†’ built / MISSING).

## Manager decisions
- Edit-mode buttons (Grid/Slip/Shuffle/Smart tool) and LUFS readouts do not exist for Music in the app: left out, listed MISSING, never faked.
- The transport "More" popover (loop in/out, fold) stays beside the LCD because its items cannot move into the studio picker without losing loop in/out access.
