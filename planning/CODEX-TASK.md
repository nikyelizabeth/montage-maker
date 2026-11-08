## STATE (updated 2026-11-07 by Claude)
Last commit: (this commit) 1.6.8 UX: Inspector clip tabs
Done: cp1 (clipTabGroups/pickTab in shared/inspector.ts, InspectorShell uses them for kind clip; test passes, typecheck ok)
Next action: cp2 label-left/value-right rows in Inspector CSS + harness screenshot reports/fidelity/video-advanced.png; then cp3 FIDELITY-GATE tick, full npm test, build.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-video-inspector-tabs
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-video-inspector
Owns: src/renderer/src/components/InspectorShell.tsx, src/shared/inspector.ts, Inspector CSS in styles.css
Must-not-touch: native/, export pipeline, project format, Quick mode

## Why
UX-video-inspector landed the header, PROXY badge and project summary card. Still missing vs VideoEditor.png v2: tabs Video / Audio / Colour / Speed, and label-left value-right rows.

## Checkpoints
1. Clip-kind Inspector shows tabs Video (transform, effects, layout), Audio, Colour, Speed (timing); every other registry category (text, background, export) stays reachable through a "More" tab or the search. Done when: a unit test lists every section id of the clip kind under exactly one tab, and uiReachability passes.
2. Property rows in those sections align label left / value right using shared components only. Done when: harness screenshot recomposed in reports/fidelity/video-advanced.png with a clip selected.
3. Tick the Inspector line in FIDELITY-GATE.md; typecheck, npm test, build.

## Manager decisions
- No Smart assists list until an assist exists (MISSING, not faked).
- Never hide a section for looks; regroup only.
