# 4925b-CA-K9-timed-track-harness
Agent: Claude
Result: done

## What
- cp1: main-side `captionsStale` flag + "transcript changed" badge in the Text panel (commits ed6ca50, de36895, 7e71939 lint fix).
- cp2: `planning/app/checks/captions-4925b.mjs`: Library More > Add captions, caption script in the project, Text > Export .srt read back equals the cues. Test hooks `MM_TEST_TRANSCRIPT`, `MM_TEST_SUBTITLE_PATH` (src/shared/testHooks.ts, unpackaged + isolated data only).
- cp3: same check now opens a project holding the clip, then compares Preview vs a real export at t=0.5 s (first cue "Hello from the test", burned in).

## Evidence (verbatim, hw.ps1 check run)
`ALL PASS 11`
- whole frame: meanAbsDiff 5.18, maxDiff 255, pixelsOver8 227700 of 2764800
- lower 40% (caption area): meanAbsDiff 6.466
- Shots: planning/app/shots/4925-library-captions-added.png, 4925-text-panel-export-srt.png, h1-4925-caption-{preview,export}.png

I looked at both frames: the caption box and text are present in both at the same place (export about 1 px higher). The diff is almost entirely the moving test clip: the export frame is 0.533 s, the preview 0.500 s (one frame apart), so the whole-frame number is not a caption error. Thresholds in the check (6 / 10) are loose for that reason.

## Not done / follow-ups
- Language-selection UI: not cheap (needs a per-asset language list from main); deferred.
- Self-built vendor ffmpeg fails the Tier-1 analysis on videos/clip01.mp4 (exit -22); the check runs with an empty cwd (ffmpeg-static). Needs its own investigation task.
- A same-frame (exportShift) compare would give a tighter caption-only diff.

Codex decision: protected-media captions stay deferred (fail closed), per the task.
