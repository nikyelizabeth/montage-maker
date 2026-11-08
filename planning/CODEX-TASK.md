## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (UX-combined-mixer-and-footer)
Done: all checkpoints (drawer song strips, bar Height/Zoom, shot, gate, tests)
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-combined-mixer-and-footer
Release: 1.6.8
Lane: A
Size: medium
Depends: 3444e4-UX-combined-unified-timeline
Owns: Combined Studio components (CombinedWorkspace / combined axis, shared AdvancedView + Arrangement used by Combined) + styles.css
Must-not-touch: native/ audio callback code, export pipeline, project data format

## Why
Manager fidelity review 2026-11-08 01:58 PT of planning/reports/fidelity/combined-app.png vs planning/designs/concept/CombinedV5.png (owner switched the target to V5 at 02:20 PT): Combined is the Video editor with a SEPARATE Music editor stacked under it (two toolbars, two overviews, two rulers, two header styles). The board is ONE unified timeline on one time axis. FAIL on every region. This task owns ONE region.
Rules: reuse what Video and Music already built (studio bar, panels, Playhead, OverviewStrip, Meter/Fader, Mirage counter, track headers); tokens only; never remove a feature (uiReachability must pass); no fake data (no backing feature -> hidden, MISSING + task id). Work through all checkpoints in this session; read big files with Grep + offset/limit only. If a follow-up is unavoidable name it <this prefix>a. git add -f planning files.

## Goal
Bottom per CombinedV5.png: summary bar "Mixer â–¾ Â· Snap: Bar Â· Suggested cuts Â· Coverage" (only metrics that exist), Zoom slider + Track height on the right; compact mixer drawer (56 px cards) with Song mix, each stem/track, Video audio, Master (shared Meter/Fader).

## Finish
Harness shot 1440x900, recompose planning/reports/fidelity/combined.png (app left, CombinedV5.png right), tick the region in FIDELITY-GATE.md (Combined), typecheck, full npm test, build.
