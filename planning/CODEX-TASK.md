# Task

Status: done
Model: sonnet
Id: UX-music-editor-mixer-polish
Release: 1.6.8
Lane: A
Size: small
Depends: none
Owns: Music Studio piano roll drawing, docked Mixer strip rows, LowerPanel help text, MusicWorkspace footer
Must-not-touch: native/ audio callback code, export pipeline, project data format

## Why
Manager review 01:50 PT of planning/reports/fidelity/music.png: Music passes on layout; these polish gaps remain. Finish all in this session; no follow-up file.

## Checkpoints
1. Piano roll notes in the clip's track colour (Keys = pink), velocity shown as the lane below (not numbers inside notes; number on hover). Keys clip in the arrangement in its track colour too (today blue).
2. Docked mixer strips: show the insert summary rows (Input / Effects / EQ / Dyn / Sends / Pan / Out from stripSummary) as compact 10 px rows above the fader like Main.png; meters visible (render the meter track even at -inf).
3. Remove the long help paragraph in the piano roll header and the "5 tracks, 9 clips Â· Drag clips..." strip above the status bar (move to tooltips/help); one status bar only.
4. Shot, recompose music.png, gate, typecheck, full npm test, build, git add -f planning files.

## Owner rule 02:29 PT
The board's SPEC / DESIGN NOTES panel is not part of the app. No help paragraphs or long hint lines in the working UI: put shortcuts/explanations behind a "?" popover + tooltips; a hint line only in L size or on first use, then hidden (remembered). See CURRENT-RULES "Help text stays out of the way".
