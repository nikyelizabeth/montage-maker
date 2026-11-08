## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (UX-music-mixer-dock-a)
Done: cp1 (Master pinned right of docked strips), cp2 (music.png recomposed, tests pass)
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-music-mixer-dock-a
Release: 1.6.8
Lane: A
Size: small
Depends: UX-music-mixer-dock
Owns: music/Mixer.tsx, styles.css (.mixer.docked block)
Must-not-touch: native/, export pipeline, project data format

## Why
Follow-up of UX-music-mixer-dock: the Master strip is not visible in the docked column at 1440x900.

## Checkpoints
1. Master strip (fader, meter, dB, Pan law select) visible and pinned at the right of the docked strips. Done when: harness shot shows it and `mixer-master` + `mixer-pan-law` testids are visible.
2. Recompose planning/reports/fidelity/music.png; typecheck; musicMixer/uiReachability/appearance tests.

## Manager decisions
- Master keeps the Pan law select inside a menu if it does not fit 52 px.
- Strip width stays 44 px.
