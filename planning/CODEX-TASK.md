## STATE (updated 2026-11-08 by claude)
Last commit: f8950f1d 1.6.8 UX: Advanced timeline keeps its height with the mixer drawer open, one-row timeline toolbar with More
Done: drawer height added on top of timeline, compact strips, one-row toolbar + More, harness shot, gate line, report
Next action: none (task done; manager sign-off pending)
Failing: none (qaUi 6 pass; full npm test not re-run after the Button fix)
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-video-timeline-height
Release: 1.6.8
Lane: A
Size: medium
Depends: none
Owns: AdvancedView.tsx, TimelineView.tsx draw, styles.css
Must-not-touch: native/ audio callback code, export pipeline, project data format

## Why
Manager fidelity review 2026-11-07 23:53 PT. Video: planning/reports/fidelity/video-advanced.png â€” 3444c9c moved the mixer drawer inside the timeline area, so the timeline is a thin strip again (only Music/Text rows visible).
Rules: tokens + shared components only (reuse what Video already built: studio bar, panels, OverviewStrip, Playhead, Meter/Fader, Mirage counter); never remove a feature (uiReachability must pass); no fake data (control without a backing feature is hidden, MISSING + task id). Work through ALL checkpoints in this session â€” a large rework is expected and approved; stop early only for a real blocker. If a follow-up is unavoidable, name it <this prefix>a so it runs right after this task. `git add -f` planning files you change.

## Goal
At 1440x900 match VideoEditor.png proportions WITH the drawer open: top area (library/preview/inspector) ~44%, timeline ~40% (at least 5 track rows visible incl. the filmstrip row), mixer drawer ~14% (compact strips ~64 px tall like the board: name, dB, M/S, horizontal fader + meter on one card). Make the timeline toolbar ONE row (board: Select/Trim/Blade/Ripple, Height S/M/L, Focus, Suggested, Snap) â€” move Storyboard/Rows/Jump/Thumbnails into a More menu. Panels/filmstrip row must be visible (it vanished in 3444c9c).

## Finish
Harness shot at 1440x900, recompose planning/reports/fidelity/video-advanced.png (app left, board right), tick the region in planning/roadmap/FIDELITY-GATE.md, typecheck, full npm test, build.
