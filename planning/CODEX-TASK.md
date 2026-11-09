## STATE (updated 2026-11-09 by Claude)
Last commit: see git log (FIX-music-bar-export-estimate-chip)
Done: chip, estimator, test, shots, typecheck/build/npm test
Next action: none, task done
Failing: none (qa:ui visual drift on unrelated pages pre-exists, see report)
Files in progress (uncommitted): none of mine

# Task

Status: done
Model: sonnet
Id: FIX-music-bar-export-estimate-chip
Release: 1.6.9
Lane: A
Size: small
Depends: none
Owns: src/renderer/src/components/Header.tsx (musicBar only), music export/bounce estimate wiring, tests, planning/app/checks shot script
Must-not-touch: Video/Music Video bars, native/, project format

# Goal
Owner rule (CURRENT-RULES): the export estimate chip is ALWAYS shown in studio bars, same styling as everything else. Manager check 2026-11-08 17:55: the Music studio bar (Header.tsx `musicBar`) has no estimate chip â€” Video/Music Video use `estimateChip` (`.studio-estimate` + ToolbarEstimate). Add the chip to the music bar between the name block and the page tabs, using the same `.studio-estimate` wrapper and ToolbarEstimate look. For a music project the estimate must be meaningful: use the music export/bounce (mixdown) estimate if one exists (grep D16/bounce/stem export estimate); if the shared estimator cannot price a music mixdown, extend it minimally (duration Ã— measured render factor) â€” do not show a video estimate for a music project. Clicking opens the music export dialog.
Must still fit at 1366x768 (shrink to short form "~2â€“4 min" when narrow, like the Video bar).

## Platform fit
- Reuses: `.studio-estimate` + ToolbarEstimate (shared studio-bar estimate pattern)
- Registers: none (if an estimator entry for music mixdown is added, note it)
- Specialised: the music mixdown estimate math
- Tests: unit test for the music estimate; shot check: run planning/app/checks/ux-music-bar-shot-1366.mjs, Read the shots yourself, chip visible and nothing clipped in all three themes; qa:ui only for music rows at 1366x768@100 and 1920x1080@150 (refresh only those music baselines, reason in report, restore others)
- New shared pattern?: no

Done-when: typecheck, npm test, build pass; shots read; report in planning/reports/.
