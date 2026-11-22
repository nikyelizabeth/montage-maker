# CA-caption-polish-proof

Agent: Claude
Release: 1.8.3
Result: done

## What
Harness `planning/app/checks/ca-caption-polish.mjs` (isolated data via startFresh; needs `npm run build` first, which I ran because the built app was stale and lacked the preset menu).
For each of 1920x1080, 1080x1920, 1080x1080: import a VTT cue (1.0-2.0 s) through the Import subtitles dialog in the Advanced Titles & text panel, apply preset `caption-social` from the Apply menu, export for real, grab frames at 0.5 / 1.5 / 2.5 s from the export and diff them (still image background).

## Real output (`planning/hw.ps1 check planning/app/checks/ca-caption-polish.mjs`)
`ALL PASS 16`. Per aspect (changed pixels, bbox of frame 1.5 s vs 0.5 s):
- 1920x1080: n=33226, x 687-1232, y 936-1002; outside cue n=0
- 1080x1920: n=15212, x 276-803, y 1733-1779; outside cue n=0
- 1080x1080: n=15208, x 276-803, y 943-989; outside cue n=0
All inside the 5% title-safe margin. Applied style confirmed in project: weight 800, size 64, uppercase, outline 7, shadow.
UI: VTT dialog shows "2 blocks - about 0:04" with parsed cues "Hello there" / "Second line" (tags and NOTE dropped); import adds the 2 text blocks; preset select has Built-in group with 5 presets and Apply changes the style.

## Shots (read)
- planning/app/shots/ca-caption-vtt-import.png
- planning/app/shots/ca-caption-presets.png
- export frames: planning/app/shots/ca-caption-<res>-{0,1,2}.png
Note: shots come out ultra-wide (5120x1392 harness window); content is correct.

## Notes / deviations
- The checkpoint-1 fixture is a harness (needs the Electron canvas rasteriser), not a node unit test; text pixels are only produced in the app.
- Only typecheck-irrelevant files changed (mjs, report, shots); full npm test not run.
- Help page stays with lane B.

## Follow-ups
none
