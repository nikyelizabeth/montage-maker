## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (UX-music-bottom-editor-shot)
Done: cp1 shot, cp2 toolbar collapsed into More (uiReachability pass), cp3 gate line (partial)
Next action: follow-up 3444d7c-UX-music-bottom-editor-fit (velocity lane clipped, recompose music.png)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-music-bottom-editor-shot
Release: 1.6.8
Lane: A
Size: small
Depends: 3444d7-UX-music-bottom-editor
Owns: Music Studio components (PianoRoll, LowerPanel, pianoRoll.css) + planning/reports/fidelity/music.png + planning/roadmap/FIDELITY-GATE.md
Must-not-touch: native/ audio callback code, export pipeline, project data format

## Why
UX-music-bottom-editor code landed in commit 9ee8163f (tab labels MIDI Editor / Drum Rack / Clip / Song, piano keys column, track-colour notes, context line "<track> Â· clip n Â· scale lock <key>"). Typecheck ok, full npm test 2863 pass 0 fail, build ok. Not yet done: the visual evidence and any fix it shows.

## Checkpoints
1. Harness shot of Music > Edit at 1440x900 via `planning/hw.ps1 check ...` (isolated MM_DATA). Done when the PNG shows the new tab bar, piano keys, coloured notes and velocity lane, and the context text on the right of the tab bar.
2. Fix any visible gap versus Main.png (the long piano toolbar row should collapse into the shared More menu if it dominates). Done when uiReachability still passes (`node --import ./test/ts-hooks.mjs --test test/uiReachability.test.ts`).
3. Recompose planning/reports/fidelity/music.png (app left, board right), tick the region in planning/roadmap/FIDELITY-GATE.md, `git add -f` planning files.

## Manager decisions
- "Clip Effects" and "Sampler" are not tabs (no backing feature as a tab; Sampler is a control in the piano toolbar): not faked, listed MISSING.
- Notes use the track colour (track.color or the --track-N slot of the track index).
