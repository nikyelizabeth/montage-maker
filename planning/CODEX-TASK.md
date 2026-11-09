## STATE (updated 2026-11-09 by Claude)
Last commit: see git log (FIX-video-bar commit)
Done: CP1 chip always visible >=1024, CP2 More ▾ before AI, CP3 shots + test
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: FIX-video-bar-narrow-estimate-and-overflow
Release: 1.6.9
Lane: A
Size: small
Depends: none
Owns: src/renderer/src/components/Header.tsx (Video/Music Video studio bar layout only), studio bar CSS, tests, planning/app/checks shot script
Must-not-touch: menu row, Music bar, commands

# Goal
Owner rules (CURRENT-RULES): the export-estimate chip is ALWAYS shown in studio bars (short form when narrow); the "AI" button replaced the old "Â·Â·Â·" button.
Manager check 2026-11-09 01:18 (planning/app/shots/menu-row-video-1280x800.png, Video studio Quick): at 1280x800 the estimate chip is missing and a trailing "Â·Â·Â·" button sits right of "AI".
1. Keep the chip visible at every width â‰¥1024 using the short form ("~2â€“4 min") â€” shrink/hide less important items first (e.g. tool icons into the overflow), never the chip.
2. The narrow-window overflow must be labelled "More â–¾" (same as the Music bar's More), placed BEFORE the AI button, and contain only items that no longer fit (no duplicates of visible controls). No "Â·Â·Â·" button.
3. Shots: Video and Music Video, Quick and Advanced, at 1024x768, 1280x800, 1366x768 (mirage); Read them yourself; nothing clipped; refresh only affected baselines with the reason.

## Platform fit
- Reuses: .studio-estimate chip, Music bar "More â–¾" overflow pattern
- Registers: none
- Specialised: which Video tools go into More first
- Tests: unit test for the overflow order; typecheck, npm test, build; shots
- New shared pattern?: no
- Workflow: export awareness + editing tools at small window sizes
- Priority tier: chip Primary; tool icons Secondary at narrow widths
- Map: overflow placement of Video bar tools
- Deviations from the board: none (owner rules); log any Flexible moves in planning/design/DESIGN-DECISIONS.md
