## STATE (updated 2026-11-07 by claude)
Last commit: see git log (UX-video-mixer-drawer)
Done: mixer drawer + bar, harness, side-by-side, FIDELITY-GATE tick, typecheck/build/full tests
Next action: none (task done)
Failing: test/profilePrivacy.test.ts:193 flaked once in a full run, passes alone (unrelated)
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-video-mixer-drawer
Release: 1.6.8
Lane: A
Size: medium
Depends: 3444c6-UX-video-timeline-and-counter
Owns: Video Studio Advanced layout (src/renderer components for Advanced mode + their CSS); shared ui/ components only by extending them
Must-not-touch: native/, export pipeline, project format, Quick (wizard) mode behaviour

## Why
Manager fidelity review 2026-11-07 22:21 PT of planning/reports/fidelity/video-advanced.png (app left, VideoEditor.png right): the Advanced layout is still the old one. FAIL on every region. 3444c CP1-4 only changed details. This task rebuilds ONE region so it matches the board. Target: planning/designs/concept/VideoEditor.png (v2) + VideoEditorV3.png (shell). Rules: tokens + shared components only; never remove a feature â€” anything moved must stay reachable (menu, command palette, "More" menu); uiReachability must pass; no fake data (a control whose feature is not built is not shown; list it MISSING + task id).

## Goal
Mixer drawer as the board: toggle "Mixer â–¾" left of a bottom bar with ducking/loudness summary; drawer shows one strip per audio track + Master: colour dot, name, dB value, M/S, horizontal fader and meter, using shared Fader/Meter components wired to the real track gain/mute/solo. Opens/closes from the timeline header toggle (added in 3444c CP3) and remembers its state. In the fidelity shot it is open.

## Finish
Re-run the video fidelity harness (same one 3444c1 used), recompose planning/reports/fidelity/video-advanced.png (app left, board right), tick this region in the Video checklist of planning/roadmap/FIDELITY-GATE.md (PASS or MISSING + task id), typecheck, npm test, build. Do not push the rest of the region into a follow-up: if the region is too big, finish it at the size of the board first, polish later.
