## STATE (updated 2026-11-08T01:50 by Claude)
Last commit: see git log (UX-music-bottom-editor-fit)
Done: cp1 layout fit, cp2 music.png + gate
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-music-bottom-editor-fit
Release: 1.6.8
Lane: A
Size: small
Depends: UX-music-bottom-editor-shot
Owns: Music Studio layout (LowerPanel, styles.css .lower-body / music edit view region), planning/reports/fidelity/music.png, planning/roadmap/FIDELITY-GATE.md
Must-not-touch: native/ audio callback code, export pipeline, project data format

## Why
UX-music-bottom-editor-shot: at 1440x900 in Music > Edit the lower panel body (`--lower-h`, default 280 px, `.lower-body` overflow auto) is taller than the visible area and the arrangement keeps its height, so the piano grid shows ~5 rows and the velocity lane is clipped under the status bar (reports/fidelity/music-bottom-editor.png). The piano toolbar is already one row (More menu, commit in this task).

## Checkpoints
1. Make the Edit view give the lower panel the remaining height (arrangement shrinks, lower body fills the rest, never taller than the work area). Done when `ux-music-bottom-editor-shot.mjs` shows the velocity lane and several notes without scrolling at 1440x900 and 1366x768.
2. Recompose planning/reports/fidelity/music.png (app left, board right), tick the region in FIDELITY-GATE.md, `git add -f`. Done when uiReachability + lowerPanel tests pass.

## Manager decisions
- Notes use the track colour; Clip Effects/Sampler are not tabs (MISSING, not faked).
- Piano tools live under the in-panel More disclosure (`piano-more`), nothing removed.
