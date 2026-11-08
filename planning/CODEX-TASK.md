## STATE (updated 2026-11-07 by Claude)
Last commit: 199b39ec 1.6.8 UX: Advanced Inspector tabs (cp2/cp3 commit follows)
Done: cp1, cp2, cp3 (npm test 2857/2858 pass 0 fail, build ok, screenshot reports/fidelity/video-advanced.png)
Next action: none; task done.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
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
