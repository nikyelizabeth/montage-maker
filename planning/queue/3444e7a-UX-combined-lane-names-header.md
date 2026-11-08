# Task

Status: queued
Model: sonnet
Id: UX-combined-lane-names-header
Release: 1.6.8
Lane: A
Size: small
Depends: UX-combined-one-axis
Owns: Combined timeline lane labels and header column (TimelineView label drawing for Combined only, Arrangement header in Combined, styles.css)
Must-not-touch: timeline data model, native/, export, project format

## Why
Remainder of UX-combined-one-axis (report planning/reports/UX-combined-one-axis.md). The ruler stack, shared origin, preview height and the hidden duplicate Music group are done.

## Manager decisions already made
- Video lane names are display labels only (no model change): map the existing groups to the V5 wording where the data allows (Text -> Titles / Captions; Panels -> Main / B-roll by row), keep the real group names in tooltips.
- The label column stays user-resizable; only its default width becomes 200 px in Combined.
- The arm (R) button stays (recording safety) but moves into the sub-line row; do not remove it.

## Checkpoints
1. Default Combined label width 200 px (persisted value wins). Done when: harness reads label width 200 on a fresh profile.
2. V5 lane names on the video lanes in Combined. Done when: shot shows the names and a unit test covers the name mapping.
3. Arm button layout in the music header. Done when: shot shows header M / S / R on one row at S, M and L heights.
4. Shot, recompose planning/reports/fidelity/combined.png, gate line, typecheck, full npm test, build, git add -f planning files.
