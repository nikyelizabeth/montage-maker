## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (1.6.8 UX: Combined inspector card)
Done: CombinedInspectorCard (clip name, V<n> sub-line, Speed/Transition in/Crop/Colour/Linked audio rows, project summary when nothing selected); typecheck ok, npm test 2868 (0 fail), build ok
Next action: harness shot at 1440x900, recompose planning/reports/fidelity/combined.png, tick Combined inspector in FIDELITY-GATE.md; SNAP CUTS TO MUSIC and EFFECTS rows are MISSING (no snap-to-music setting on the video timeline; resolved look only)
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-combined-inspector
Release: 1.6.8
Lane: A
Size: medium
Depends: 3444e3-UX-combined-shell-transport
Owns: Combined Studio components (CombinedWorkspace / combined axis, shared AdvancedView + Arrangement used by Combined) + styles.css
Must-not-touch: native/ audio callback code, export pipeline, project data format

## Why
Manager fidelity review 2026-11-08 01:58 PT of planning/reports/fidelity/combined-app.png vs planning/designs/concept/CombinedV5.png (owner switched the target to V5 at 02:20 PT): Combined is the Video editor with a SEPARATE Music editor stacked under it (two toolbars, two overviews, two rulers, two header styles). The board is ONE unified timeline on one time axis. FAIL on every region. This task owns ONE region.
Rules: reuse what Video and Music already built (studio bar, panels, Playhead, OverviewStrip, Meter/Fader, Mirage counter, track headers); tokens only; never remove a feature (uiReachability must pass); no fake data (no backing feature -> hidden, MISSING + task id). Work through all checkpoints in this session; read big files with Grep + offset/limit only. If a follow-up is unavoidable name it <this prefix>a. git add -f planning files.

## Goal
Inspector per CombinedV5.png: selected clip name + "V1 Â· bars 13-15 Â· 2 bars Â· 00:05:00" sub-line; "SNAP CUTS TO MUSIC" segmented control Off / Beat / Bar / Section (wired to the existing snap setting if present, else MISSING); compact label/value rows (Speed, Transition in, Crop, Colour, Linked audio); EFFECTS list rows. Nothing selected -> short project summary card.

## Finish
Harness shot 1440x900, recompose planning/reports/fidelity/combined.png (app left, CombinedV5.png right), tick the region in FIDELITY-GATE.md (Combined), typecheck, full npm test, build.
