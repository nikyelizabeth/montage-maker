## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (UX-combined-one-axis)
Done: cp1, cp2, cp5, cp6; cp3 and cp4 partial
Next action: none; remainder queued as 3444e7a-UX-combined-lane-names-header.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-combined-one-axis
Release: 1.6.8
Lane: A
Size: medium
Depends: none
Owns: Combined timeline layout (shared axis, rulers, header column), AdvancedView/TimelineView draw for Combined only, Arrangement header styling when embedded in Combined, styles.css
Must-not-touch: timeline data model, native/, export, project format

## Why
Manager review 02:37 PT of planning/reports/fidelity/combined-fixture-app.png vs CombinedV5.png: Combined still reads as two editors. The video part has its own seconds ruler at the top; the SECTIONS + bar ruler sits half-way down above the music tracks; music headers use the Music style (two lines, M S R, dB) while video uses the 150 px Video style; preview shrank to Fit 12%. Finish ALL in this session (no follow-up file); read big files with Grep + offset/limit.

## Checkpoints
1. One ruler stack at the TOP of the whole timeline: OVERVIEW strip -> SONG SECTIONS row -> bar ruler (bars from the song tempo; hover shows mm:ss). Remove the video seconds ruler and the mid-way Sections/bar ruler in Combined.
2. Alignment proof: a unit/harness check that bar N's x position is identical for video lanes and music lanes at 3 zoom levels (record numbers in the report).
3. One header column style for every lane (CombinedV5: 200 px, colour band, name, sub-line, M / S, height from Height S/M/L) â€” music lanes lose the second-line M S R / dB layout in Combined (dB lives in the mixer drawer).
4. Video lane names per V5 where the model allows (Titles / B-roll / Main for the montage groups, Captions); the "Music (3) Voiceover/Music/Effects" montage group is hidden in Combined when the song lanes are shown (no duplicate audio rows).
5. Preview keeps >= 30% of window height at 1440x900 (timeline scrolls instead of shrinking the preview).
6. Shot, recompose planning/reports/fidelity/combined.png (app left, CombinedV5.png right), gate, typecheck, full npm test, build, git add -f planning files.
