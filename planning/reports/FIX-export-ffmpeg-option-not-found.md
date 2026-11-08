# FIX-export-ffmpeg-option-not-found
Agent: Claude
Result: done

## Finding
Export is NOT broken in the app and the bundled ffmpeg did not change (PQ-8 c317500 only bumped vite, electron, @vitejs/plugin-react; ffmpeg-static/ffprobe-static untouched).
Real ffmpeg command captured (temporary stderr dump, reverted): `-framerate 30 -i ...\clip01.mp4 ...` then `Option framerate not found.`
Cause: the harness `makeProject` (planning/app/checks/lib/fresh.mjs) defaulted every media item to `kind: 'image'` unless the spec gave `mediaInfo.kind`. mp2-export-baseline.mjs and pq9b-open-export-cache.mjs pass a `.mp4` without a kind, so the app (correctly) used the still-image input (`-framerate`) on a video.

## Changes
- planning/app/checks/lib/fresh.mjs: default kind is `video` for .mp4/.mov/.mkv/.webm/.avi/.m4v, else `image` (explicit `mediaInfo.kind` still wins).
- test/ffmpegSegmentSmoke.test.ts: new smoke test running the real bundled ffmpeg (directly and through `runFfmpeg`) with the segment encoder's input/output options on a tiny generated clip.
- No change to src/main; no dependency change; docs/DEPENDENCIES.md unchanged.

## Evidence
- `planning/hw.ps1 check planning/app/checks/mp2-export-baseline.mjs`: before `FAIL ... Option not found`; after `PASS  export of a video project works without the player ...mp2base.mp4`.
- `npm run typecheck`: clean. `npm test`: tests 2374, pass 2373, fail 0, skipped 1. `npm run build`: ok.
- Smoke test: pass (1/1).

## Follow-ups
- pq9b-open-export-cache.mjs now gets past the project build but reports `exportStatus: null` (its own export step does not complete/poll correctly); fix in a PQ-9b follow-up so cache.totalMiB and openMs can be recorded.
- budgets.json note for cache.totalMiB still cites the old failure; update when cache.totalMiB is measured.
