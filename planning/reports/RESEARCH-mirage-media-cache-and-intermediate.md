# Report: RESEARCH-mirage-media-cache-and-intermediate (3514k)

Agent: claude-opus
Result: done (Stage 1 measured; Stage 2 condition not met yet → follow-up 3514kb measures the in-app scrub path)
Date: 2026-11-11

Journey status: no journey changed. Research only: prototype bench scripts under planning/app/checks, one package.json
script line, and a new benchmark doc. No product code, export format, default or project format touched.

## What and why
Owner question (2026-11-09 14:49 and the additions after it): can a Mirage-specific, frame-addressable intermediate/cache
beat existing formats in real Mirage workflows? Measured with a new prototype harness. Full results, tables and the
Stage 2/3/4 recommendations are in **docs/benchmarks/media-cache-intermediate.md**.

## Findings (short)
1. No new format is justified (Stage 3: not now). Existing formats cover lossless + alpha, 10/12-bit, float/HDR,
   intra-only seek and corruption detection.
2. Audio headroom: no win available. 16 `<video>` proxy panels or 16 realtime UT Video decoders beside an 8-track song
   leave 0 overruns/late/missing/xruns (cpuPeak ≤ 1.8 %).
3. Multi-panel playback: the current 540p H.264 proxy is the cheapest to decode (25 panels at ≥ 158 fps each, ~4 MB/s).
   FFV1, CineForm and zstd-RGBA miss realtime at 25 panels. MJPEG q3 is the best non-H.264 proxy (licensing fallback).
4. Scrub/seek: the in-process zstd frame cache (MMFC prototype: zstd per frame + index + CRC32) fetches 1080p frames in
   4 ms (yuv420p) / 18 ms (RGBA), backwards as fast as forwards. It is bit-exact, and on clean content it is the smallest
   lossless RGBA option (81.5 Mbit/s vs QOI 117, UT Video 331). The comparison was with per-process FFmpeg fetches
   (~45 ms for the proxy), not the app's `<video>` scrub, so it is **not yet a measured win under the manager's
   rule** → 3514kb.
5. Export graph: measured win. 16 panels sharing one source: scale once before the split = 3.3× less CPU. Loop-segment
   decode once = ~20× less CPU and 10× less RSS than per-panel re-decode → proposed to the 3514n render-graph planner.
6. Side finding: `xstack` in our FFmpeg build crashes (0xC0000374) on odd-sized 4:2:0 tiles at odd y offsets (13+ tiles of
   240×135). The app is not exposed (layouts.ts keeps cells even); recorded only.

## Codex decisions (safest option)
- Stage 2 build tasks **not queued**: the manager's condition (measurable scrub/seek or headroom win) is not proven
  in the app. Queued a measurement follow-up instead of a build.
- Export-graph optimisation goes to `planning/replan/proposed-tasks/` (SPEED rule: planning/research proposes, the manager places).
- HAP, JPEG XL and Basis/KTX2 were recorded as untested (not in build) rather than adding libsnappy/libjxl to the FFmpeg
  build. That is a build change outside this task's Owns.
- package.json got one script line (`cache:bench`). It is outside Owns, but CURRENT-RULES §9 requires running scripts via npm.

## Commits
- (this commit) RESEARCH-mirage-media-cache-and-intermediate: cache:bench + headroom multi-panel cases + benchmark doc

## Tests and runs (real output, all on i9-10900K, NOT quiet)
- `npm run cache:bench -- --part codecs` → 29 FFmpeg rows (24 ok; HAP×3 "Encoder not found", JPEG XL×2 "Unrecognized
  option 'distance'"), plus 9 MMFC rows all `bitExactVsInput: true`.
- `npm run cache:bench -- --part codecs --noise 0 --only …` → 16 FFmpeg rows + 9 MMFC rows, all ok.
- `npm run cache:bench -- --part seek --only …` → 11 FFmpeg + 3 MMFC rows, spawnBaselineMs 24.5.
- `npm run cache:bench -- --part panels --seconds 4` → 10 candidates × {4,9,16,25}; not realtime at 25: FFV1 420 (20.8),
  CineForm high (29.1), MMFC RGBA (28.9).
- `npm run cache:bench -- --part share` → 5 cases ok (the first two attempts crashed xstack, see side finding; fixed by even tiles).
- `npm run codec:interop -- --headroom --seconds 30 --song 8 --cases none,h264-proxy,h264-16video,utvideo-16dec --tag cache-multipanel`
  → none: played 0.373 s (start glitch); h264-proxy ok (0/0/0/0, 968/0 frames); **h264-16video and utvideo-16dec: "TypeError: fetch failed"**.
- Re-run `--cases none,h264-16video --tag cache-16video-rerun` → both ok: 16-video 30.011 s, 0/0/0/0, 15695 frames / 0 dropped.
- `--cases none,utvideo-16dec --tag cache-utv16` → both ok: 0/0/0/0, cpuPeak 0.0184.
- `npm run typecheck` → `tsc --noEmit` clean (no output). No product code changed and no test covers package.json
  scripts (grep of test/ for codec:bench: none), so the full npm test was not run (research-only task).

## Not done / untested
HAP/HAP-Q/HAP-Alpha, JPEG XL, Basis/KTX2 (not in build or not installed); GPU use/memory; 4K and HDR round trips; real
disk bandwidth; in-app `<video>` seek latency (3514kb); real-device 16-panel headroom; QUIET repeat; LZ4 (no package).
Licence/patent rows in the doc are unverified (no web access) → legal packet 3495f3.

## Follow-ups
- planning/queue/3514kb-RESEARCH-in-app-scrub-latency-frame-cache.md (in-app scrub latency, Stage 2 decision, 16-video flake re-run).
- planning/replan/proposed-tasks/PROPOSED-export-shared-scale-and-loop-segments.md (for the manager).

## Manager: delete
- planning/reports/cache-bench-codecs-1080p-smoke.{json,md} and cache-bench-share-540p-dbg.{json,md} (debug runs, not committed).
