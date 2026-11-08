# UX-timeline-combined-shot
Agent: claude
Result: done

## What
`planning/app/checks/ux-timeline-shots.mjs` Combined section now: restarts the app (opening a project over the open music session fails with "base project did not open"), seeds `planning/spikes/tm/f1.montage.json` + `starterMusicSection({})` (as ux-combined-shot.mjs does; a plain video project has no music section, so "Add audio" there only adds a background track and no music lanes appear), opens it at 1440x900 via `MM_TEST_WINDOW_SIZE`, switches to Combined + Advanced, then adds tone.wav through Command Search "Add audio".

## Evidence
`hw.ps1 check planning/app/checks/ux-timeline-shots.mjs`: 12/12 passed, incl. `combined studio shows video + music lanes {"noVideo":false,"clips":1,"lanes":4,"combinedMusic":true}`.
Shot: planning/app/shots/ux-tl-combined-1440-dark.png (video tracks Main/B-roll/B-roll 2 above, Audio 1-4 lanes below with tone.wav waveform, shared playhead). No "No video yet".
Note: the clip is added to the music section of the seeded project; typecheck not needed (check script only).

## State shots vs TimelineElementsV1 (Music studio, 1440x900 dark)
- hover-line (ux-tl-state-hover-line.png): PASS - thin vertical hover line at the pointer x in the lanes.
- playhead-scrub (ux-tl-state-playhead-scrub.png): PASS - playhead and bar/time counter move to 003|2|000, 0:04.50.
- selected-clip (ux-tl-state-selected-clip.png): MISSING (unclear) - synthetic `.click()` on the clip shows no distinct selection outline distinct from the unselected clip's blue border; this shot also still carries the loop band from the previous state. Cause is the script (synthetic click, no reset between states), not confirmed as an app defect.
- In/Out/markers on music: MISSING-by-model (manager decision).
- Combined shot has no hover/scrub variants: not requested.

## Not done
- Reset the loop band before selected-clip and use a pointerdown/up sequence for selection.
