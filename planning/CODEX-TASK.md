## STATE (updated 2026-11-11T13:55Z by claude-opus)
Last commit: (this commit) RESEARCH-in-app-scrub-latency-frame-cache cp1
Done: CP1 (scrub-latency-video.json: <video> 540p/1080p p95 4.5-5.1 ms all patterns)
Next action: commit CP2 (scrub-latency-mmfc.json, already measured in the same run), then CP3 decision row, CP4 headroom x3.
Failing: none
Files in progress (uncommitted): planning/reports/scrub-latency-mmfc.json, planning/reports/scrub-latency.md

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: RESEARCH-in-app-scrub-latency-frame-cache
Release: 1.6.11
Lane: A
Size: medium
Depends: 3514k (done: docs/benchmarks/media-cache-intermediate.md, planning/app/checks/cache-bench.mjs)
Owns: planning/app/checks/cache-bench.mjs, planning/app/checks/codec-headroom.mjs, planning/app/checks/scrub-latency.mjs (new), docs/benchmarks/media-cache-intermediate.md, planning/reports
Must-not-touch: src/ (no product code), export formats, defaults, project format

## Goal
3514k showed an in-process zstd frame cache (MMFC prototype) fetches any 1080p frame in 4 ms (yuv420p) / 18 ms (RGBA) median,
backwards as fast as forwards, but compared it only with per-process FFmpeg fetches. The manager's Stage 2 rule needs a
measured win in the app's real scrub path. Measure it.

## Checkpoints
1. In-app `<video>` scrub latency (isolated app via lib/fresh.mjs, like codec-headroom.mjs): the 540p H.264 proxy made with
   the exact proxies.ts args, at 540p and 1080p; for forward step (+1 frame), backward step (âˆ’1 frame), random seek
   (12 seeded positions) and a 2 s backward drag at 30 updates/s, measure time from `currentTime =` to `requestVideoFrameCallback`
   (or `seeked`) for each. Done when: planning/reports/scrub-latency-video.json has median/p95 per pattern and size.
2. Frame-cache path, prototype only (inside the harness, not product code): MMFC zstd-1 frames read in the main process of a
   test script, sent to the app window over CDP or a local `fetch` from a harness-only server, drawn to a canvas
   (`putImageData` / `VideoFrame` + WebGL if available); same patterns and timing (request â†’ frame drawn). Done when:
   scrub-latency-mmfc.json has the same table.
3. Decision row in docs/benchmarks/media-cache-intermediate.md: "MMFC beats `<video>` proxy p95 backward-step latency by â‰¥ 2Ã—
   at 1080p: yes/no". If yes, write Stage 2 build tasks (internal frame cache, documented replaceable parts, licence-checked)
   into planning/replan/proposed-tasks/ for the manager, as the 3514k manager decision allows. If no, record "Stage 2 frame
   cache not justified" and stop.
4. Re-run `npm run codec:interop -- --headroom --seconds 30 --song 8 --cases none,h264-16video` 3Ã— and attach the app log
   if the "fetch failed" seen once in 3514k recurs (renderer crash vs CDP drop).

## Manager decisions already made (3514k)
- No new user-facing format (Stage 3 not justified); a frame cache is internal only.
- Keep today's 540p H.264 proxy as the multi-panel proxy; MJPEG q3 is the measured licensing fallback.
- HAP / JPEG XL / Basis are deferred (not in the build; HAP needs a GPU texture path, which belongs to the gated WebGPU work).
- Export-graph shared scale + loop segments were proposed separately (planning/replan/proposed-tasks/PROPOSED-export-shared-scale-and-loop-segments.md).
- All runs non-QUIET are labelled indicative.

## Commit rule
One commit per checkpoint, subject ending `(Claude)`, report planning/reports/RESEARCH-in-app-scrub-latency-frame-cache.md.
