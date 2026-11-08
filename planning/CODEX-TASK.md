## STATE (updated 2026-11-07 by claude)
Last commit: see git log (UX-video-layout-proportions)
Done: layout defaults 300/340/360, region chrome (10 px radius, 1 px border, caps 10 px titles), harness + side-by-side, gate line
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-video-layout-proportions
Release: 1.6.8
Lane: A
Size: medium
Depends: 3444c2-UX-video-shell-bar
Owns: Video Studio Advanced layout (src/renderer components for Advanced mode + their CSS); shared ui/ components only by extending them
Must-not-touch: native/, export pipeline, project format, Quick (wizard) mode behaviour

## Why
Manager fidelity review 2026-11-07 22:21 PT of planning/reports/fidelity/video-advanced.png (app left, VideoEditor.png right): the Advanced layout is still the old one. FAIL on every region. 3444c CP1-4 only changed details. This task rebuilds ONE region so it matches the board. Target: planning/designs/concept/VideoEditor.png (v2) + VideoEditorV3.png (shell). Rules: tokens + shared components only; never remove a feature â€” anything moved must stay reachable (menu, command palette, "More" menu); uiReachability must pass; no fake data (a control whose feature is not built is not shown; list it MISSING + task id).

## Goal
Region sizes as the board at 1440x900 (and scale with window): Library pool left 300 px, viewer centre, inspector right 340 px, all three in the top area of ~52% height; timeline area below takes ~42% height (today it is a thin ~100 px strip); mixer drawer (3444c7) slides up over the bottom of the timeline. Panel chrome: 10 px radius panels on #0B0C10, 1 px #262A35 borders, region titles in caps 10 px +0.6. Splitters keep working and their sizes persist.

## Finish
Re-run the video fidelity harness (same one 3444c1 used), recompose planning/reports/fidelity/video-advanced.png (app left, board right), tick this region in the Video checklist of planning/roadmap/FIDELITY-GATE.md (PASS or MISSING + task id), typecheck, npm test, build. Do not push the rest of the region into a follow-up: if the region is too big, finish it at the size of the board first, polish later.
