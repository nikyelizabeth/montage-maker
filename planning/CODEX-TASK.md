## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (UX-player-full-studio-layout)
Done: cp1 layout, cp3 checks; cp2 partial (1440x900 only)
Next action: follow-up queue/3444f9a-UX-player-fidelity-shots.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-player-full-studio-layout
Release: 1.6.8
Lane: A
Size: medium
Depends: none
Owns: src/renderer (Player studio layout: MediaPlayer.tsx and Player styles), planning/app/checks/ux-player-fidelity-shot.mjs, planning/reports/fidelity/
Must-not-touch: native/ audio callback code, export pipeline, project data format

## Why
Split from UX-fidelity-docs-browser-player (partial). The docked Player is a ~575 px floating panel over Library; PlayerV3 shows a full-studio layout (large viewer, right-hand playlist, bottom transport bar). Already done: scrubber, counter block, queue thumbnails, pills, info side panel (see planning/reports/UX-fidelity-docs-browser-player.md).

## Checkpoints
1. Full-studio Player layout per planning/designs/concept/PlayerV3.png: large viewer, right-hand playlist with thumbnails, bottom transport. Done when the shot script passes and no horizontal overflow at 1440x900. Queue subtitle (type, duration) only where the data exists.
2. Side-by-side PNG vs PlayerV3 in planning/reports/fidelity/ with every visible difference and its fix or reason; Light + High-contrast, 1366x768 / 2560x1440 / 3440x1440 / 150% shots.
3. Typecheck, player tests, uiReachability, full npm test + build before the last commit. `git add -f` new planning files. Report planning/reports/UX-player-full-studio-layout.md.

## Manager decisions
- Not built, stay hidden (never faked): chapter-coloured waveform, waveform A-B range, comments and loudness cards.
- Browser Downloads/Captures/Save to Library: backing feature missing, needs a separate feature task (src/main/browser.ts has no downloads list or captures store).
- Documents studio: does not exist in src/renderer; blocked until a Documents studio task (gate G-DOCS) lands.
