## STATE (updated 2026-11-08 by claude)
Last commit: 9d22f084 1.6.8 UX: UX-video-inspector-polish clip inspector compact rows
Done: checkpoints 1-3 (rows; Colour tab already exists; shot + gate line); typecheck, npm test 2874/2873 pass, build ok
Next action: none, task done
Failing: none
Files in progress (uncommitted): none of mine (planning report/STATE only)

# Task

Status: done
Model: sonnet
Id: UX-video-inspector-polish
Release: 1.6.8
Lane: A
Size: small
Depends: none
Owns: Video Advanced inspector (Properties panel) layout + CSS
Must-not-touch: inspector behaviour/commands, native/, project format

## Why
Manager review 01:10 PT: Video passes on layout; the inspector content with a clip selected is still a stack of form sections ("Clips Â· Apply to Â· Selected clips Â· Titles Â· Photo length Â· Flip Â· Filters") while VideoEditor.png shows compact label-left / value-right rows (Position, Speed, Stabilize, Look, Reframe) under Video/Audio/Colour/Speed tabs.

## Checkpoints
1. Video tab: the first block is the compact property rows (label left, value right, 28 px rows, click to edit inline / open popover). Long forms (Apply to, Filters, Titles) become collapsed sections below the rows.
2. Colour as its own tab when the colour feature exists (today under More).
3. Shot, recompose video-advanced.png, gate, typecheck, full npm test, build. git add -f planning files. No follow-up file.
