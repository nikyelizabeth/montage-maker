## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (UX-player-fidelity-shots)
Done: cp1 shots 4 sizes x 3 themes, cp2 4-item playlist + --player-top verified, cp3 side-by-side + differences doc
Next action: none; task done
Failing: none
Files in progress (uncommitted): none (SIGNOFF.md dirty from before, not mine)

# Task

Status: done
Model: sonnet
Id: UX-player-fidelity-shots
Release: 1.6.8
Lane: A
Size: small
Depends: UX-player-full-studio-layout
Owns: planning/app/checks/ux-player-fidelity-shot.mjs, planning/reports/fidelity/, src/renderer/src/styles.css (Player rules only)
Must-not-touch: native/, export pipeline, project data format

## Why
UX-player-full-studio-layout shipped the layout but only captured 1440x900. Remaining evidence and polish.

## Checkpoints
1. Shots Mirage + Light + High-contrast at 1366x768, 2560x1440, 3440x1440 and 150 % (use `PLAYER_SIZE`, or add a size argument to the script that does not need an env prefix). Done when no horizontal overflow in each and shots are in planning/reports/fidelity/.
2. Make the shot import 3+ library items so the playlist shows several rows; replace the fixed `--player-top: 72px` with a measured value if it is wrong at 150 %.
3. Composite side-by-side PNG vs PlayerV3 in planning/reports/fidelity/; update player-v3-differences.md. `git add -f` new files. Typecheck + player tests.

## Manager decisions
- Chapter waveform, A-B waveform range, comments and loudness cards stay hidden (never faked). Queue subtitle only where data exists.
