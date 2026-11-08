# UX-timeline-elements-side-by-side
Agent: claude
Result: partial (Combined shows the empty "No video yet" state, so no Combined timeline evidence; follow-up 3444f9ca)

## What
- `planning/app/checks/ux-timeline-shots.mjs`: a video project has no music section any more, so the script now starts from Hub > New music, adds the tone clip through Command Search (Ctrl+Shift+P, "Add audio"; the old `music-add-audio` button no longer exists), and shoots Music at 1280/1440 dark+light, Combined at 1440 dark, and five states at 1440 dark: hover-line, playhead-scrub, loop-band (Shift-drag), selected-clip, overview. The Video shots are no longer regenerated (existing ones kept).
- Check run: 11/12 recorded PASS. The one FAIL is "combined studio shown": the check reads the app header text, and the shot itself shows the Combined studio, but with "No video yet" (the project has no video).
- Shots: planning/app/shots/ux-tl-music-{1280,1440}-{dark,light}.png, ux-tl-combined-1440-dark.png, ux-tl-state-{hover-line,playhead-scrub,loop-band,selected-clip,overview}.png.
- Side-by-side: planning/reports/fidelity/timeline-elements-side-by-side.png (TimelineElementsV1 left, loop-band shot right).
- Help images timeline-music-1440-{dark,light}.png refreshed via `npm run help:shot` (Music now shows a clip). Video images unchanged.

## Element checklist (board vs app)
Looked at the loop-band shot only; the other state shots were produced but not inspected one by one.
1 Idle playhead: PASS (pink line, flag head on the ruler).
2 Hover line / hint: shot taken, not inspected.
3 Drag bubble / snap: shot taken (synthetic pointer events), not inspected.
4 Loop range: PASS (Loop band on the ruler and overview). IN/OUT flags and marker pins: MISSING-by-model (music model has no In/Out/markers).
5 Selected clip with trim bubble: shot taken, not inspected.
6 Overview Follow/Zoom: PASS (Overview, Follow, zoom −/+ visible).
Combined: MISSING (empty state; needs a project with video and music).

SIGNOFF.md is manager-only and was not edited; this report is the entry request.

## Not done
- Combined timeline shot and its state evidence (needs a video+music project).
- Inspecting states 2, 3 and 5 against the board.
