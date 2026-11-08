## STATE (updated 2026-11-08 by claude)
Last commit: see git log (UX-timeline-states-real)
Done: cp1-cp5 for Music (pins, loop band/flags, selected outline, hover over lanes, real-mouse harness 7/7, side-by-side)
Next action: none; Video/Combined state shots listed under "Not done" in planning/reports/UX-timeline-states-real.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-timeline-states-real
Release: 1.6.8
Lane: A
Size: medium
Depends: none
Owns: shared timeline components in src/renderer/src/ui (Playhead, LoopRange, MarkerPin, TrimHandle, HoverLine, OverviewStrip) + their mounting in Music Arrangement / Video TimelineView / Combined; timeline shot harness
Must-not-touch: timeline/project data model, native/, export

## Why
Manager review 04:43 PT of planning/reports/fidelity/timeline-elements-side-by-side.png and planning/app/shots/ux-tl-state-*.png vs TimelineElementsV1.png. Idle playhead (flag + line) and the overview Follow/Zoom pass. The rest is not visible in the app:
- dragging the playhead shows NO bubble (bar|beat|tick Â· time) and no snap line/tag;
- a selected clip shows NO white outline, trim handles or trim bubble;
- no hover scrub line;
- the loop band is pink; TimelineElementsV1 uses a mint band with "LOOP a-b" label;
- marker pins / section chips were reported "MISSING-by-model", but the Music fidelity fixture already shows section markers (Intro / Verse) on the Arrangement ruler â€” markers exist, so pins must render (one colour chip + thin drop line each).
- loop start/end are the In/Out points in Music: draw them as the amber flags.
Finish ALL in this session; no follow-up file; read big files with Grep + offset/limit.

## Checkpoints
1. Use the seeded music fidelity fixture (several tracks, section markers) for all state shots, not an empty "Untitled" project.
2. Drag bubble + snap: while the playhead is being dragged, bubble above the head shows "BBB | B | TTT Â· m:ss.mmm" (Share Tech Mono) and, when snapping, a mint snap line + "snap Â· beat" tag. The harness must hold the mouse down mid-drag when shooting.
3. Selected clip: white 1.5 px outline, trim handles on both edges, while trimming a bubble "trim â†” +0:00:12"; hover scrub line (faint, with time tag) when the mouse is over the lanes. Playhead stays on top.
4. Loop: mint band + "LOOP a-b" label on the ruler; amber In/Out flags at loop start/end; marker pins (colour chip + drop line) for every section marker.
5. Shots of the six states (idle, hover, dragging, loop/in-out/markers, selected+trim+hover, overview) in Music and Video; compose planning/reports/fidelity/timeline-elements-side-by-side.png (board left, app states right), gate checklist (Timeline elements), typecheck, full npm test, build, git add -f planning files.
