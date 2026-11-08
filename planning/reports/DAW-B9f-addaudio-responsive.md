Task: DAW-B9f-addaudio-responsive · Result: done

Changes:
- src/shared/music/importTarget.ts (new): `pickImportTrack` (first audio track with no clip overlapping the new clip) and `nextAudioTrackName`.
- src/renderer/src/store/musicImport.ts: Add audio uses them; a track is added only when every audio track is busy at the playhead.
- test/musicImportTarget.test.ts (new): reproduces the defect (two adds at the same playhead) and the full-house case.
- src/shared/testHooks.ts, src/main/index.ts: test-only `MM_TEST_WINDOW_SIZE=WxH` (content size) and `MM_TEST_DPR`, honoured only via `testHooksOn` (unpackaged, MM_TEST_HOOKS=1, isolated data).
- src/renderer/src/styles.css: `.music-workspace` gets min-width:0, max-width:100%, overflow:auto (children don't shrink); `.arr-scroll` max-height 40vh, min-height 120px.
- planning/app/checks/b9e-run.mjs (gitignored folder, so not committed): runs each size as its own app start; switches studio via menu or radio group.

Cause of the defect: not extra tracks. The "Songwriter" template has 4 empty tracks. Add audio always used the first audio track, so two adds at playhead 0 stacked two clips on Audio 1 at start 0 and only one showed. Now the second goes to Audio 2.

Commits: 3b9684e DAW 1.6.5: DAW-B9f: Add audio picks the first audio track free at the playhead ...

Checks: typecheck clean; test/musicImportTarget.test.ts 2/2; full npm test 2003 tests, 2002 pass, 0 fail (1 skipped); npm run build ok.

Deviations / open questions:
- b9e-run.mjs lives under the gitignored planning/ folder, so it is not in the commit.
- Before the CSS fix the whole workspace was 2547px wide at every size (horizontal overflow, arrangement squeezed to 25px at 720). After: no horizontal scroll at any size.
- At 1280x720 the workspace scrolls vertically: transport and arrangement fit, mixer is partly and inspector fully below the fold (reached by scrolling the workspace). Not changed further.

In-app checks (all via b9e-run.mjs):
- 1280x720 DPR1: pass (hScroll false, 2 clips on Audio 1 and Audio 2, 4 strips) planning/app/shots/165-b9-1280x720-dpr1.png
- 1920x1080 DPR1: pass, everything in view planning/app/shots/165-b9-1920x1080-dpr1.png
- 1280x720 DPR1.5: pass (window 1282x723, no hScroll) planning/app/shots/165-b9-1280x720-dpr1.5.png
- Play: playhead moved. Video<->Music switch while playing: clips/tracks identical, still playing. Shots 165-b9-playing/video/back.png.

Manual checks needed: only feel of faders/sound (not checkable by harness).
