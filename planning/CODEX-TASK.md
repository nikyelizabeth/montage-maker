## STATE (updated 2026-11-11T13:50Z by claude-opus)
Last commit: (this commit) RESEARCH-mirage-media-cache-and-intermediate: Stage 1 benchmark
Done: Stage 1 (codecs noisy+clean, seek, panels, share, multi-panel headroom), Stage 2/3/4 recommendations, follow-up 3514kb, proposal PROPOSED-export-shared-scale-and-loop-segments
Next action: none (task done); 3514kb measures the in-app scrub path
Failing: none (headroom 16-video case lost CDP once, re-run clean; recorded)
Files in progress (uncommitted): none

# Task

Status: done
Output: see CODEX-LOG line for sha
Model: opus
Agents: claude-opus
Id: RESEARCH-mirage-media-cache-and-intermediate
Release: 1.6.11
Lane: A
Size: large
Depends: 3514e (matrix + benchmark harness)
Owns: docs/benchmarks/media-cache-intermediate.md (new), planning/app/checks prototype bench scripts (prototype code only, not shipped), planning/reports
Must-not-touch: shipped export formats, defaults, project format

# Goal
Owner 2026-11-09 14:49 (custom encoder idea, reviewed with ChatGPT). Question to answer with measurements: can a Mirage-specific, frame-addressable intermediate/cache format beat existing ones for Mirage's real workflows (scrubbing incl. backwards, frame-accurate seek, repeated renders, effect caching, alpha, 10/12/16-bit + HDR, crash-safe partial renders, music-to-picture playback without hurting the audio engine)?
Not in scope: writing our own H.264/HEVC/AV1 encoder (own code â‰  own patent rights).
Stage 1 (this task) â€” benchmark: FFV1, CineForm, DNxHR (internal only), OpenEXR (ZIP/PIZ/DWA), raw, HAP / HAP-Alpha / HAP-Q (GPU-decoded texture codec, used in VJ/live tools â€” relevant to Live/DJ/Stage studios; verify licence and texture-compression patent status), JPEG XL lossless/visually lossless frames, and a prototype "Zstandard or LZ4 compressed frame + frame index" container (BSD routes). Measure file size, encode speed, decode latency (fwd/back/random), CPU/GPU use, audio-engine headroom during playback, quality (PSNR/SSIM/bit-exact), memory.
Stage 2 (recommend only) â€” Mirage media cache for previews/proxies/render intermediates built on documented, replaceable components; no new user-facing export format.
Stage 3 (recommend only) â€” whether a real "Mirage Intermediate" format is justified: spec, versioning, corruption recovery, external decoder strategy. Only if Stage 1 shows existing formats can't meet the requirements.
Stage 4 â€” legal/patent review before any new format is distributed. Report in the three compliance categories.

Manager decision 2026-11-09 14:51 (owner delegated: "do what you think is best"): if Stage 1 shows a measurable win (scrub/seek latency or audio-engine headroom), the manager approves Stage 2 â€” queue the Mirage media cache (internal previews/proxies/intermediates, documented replaceable components, licence-checked) as build tasks without waiting for the owner. A new user-facing Mirage Intermediate format (Stage 3) still goes to the owner as a batched proposal. No own H.264/HEVC encoder.

## Added 2026-11-09 14:54 (owner, via ChatGPT) â€” this task IS the separate small workstream; 3514e stays as is
Extra candidates for Stage 1: JPEG XL frame intermediate (lossless + visually lossless, HDR, alpha, layers; libjxl BSD-3 + IP grant â€” verify) with our own timeline index; QOI for 8-bit thumbnails/frame cache/storyboards (MIT); AV1 all-intra (libaom all-intra mode / SVT-AV1) vs CineForm/FFV1/DNxHR â€” reject if too slow/large; BBC Dirac/VC-2 brief feasibility note only (low priority).
Render package concept: manifest (timing, frame index, colour, version) + reviewed frame/segment codec + PCM/FLAC audio + checksums/resume state â€” as cache/archive/internal exchange between studios; enables resumable exports. Prototype only.
Promotion rule: a candidate enters the roadmap only if it measurably beats an existing solution in a real Mirage workflow (compression, speed, memory, seek latency, colour fidelity, implementation complexity all reported).

## Added 2026-11-09 14:59 (owner, via ChatGPT)
- Benchmark on REAL multi-panel workloads (e.g. 4/9/16/25-panel montages at 1080p/4K, plus a Live/VJ-style layered playback): current preview pipeline vs HAP (priority) vs Basis Universal / KTX2 GPU-texture frame cache (Apache-2.0 + dependency notices). Measure panels-at-realtime, CPU/GPU, GPU memory, disk size, and audio-engine headroom.
- Ut Video added to the lossless comparison (next to FFV1). JPEG 2000 (OpenJPEG): note only, future cinema/archive option.
- Stage 2 design target â€” multiple internal media representations, each optimised for one job: original (untouched) Â· editing proxy Â· GPU playback cache Â· lossless intermediate Â· delivery encoder (via 3514d). Native editing performance must not depend on which H.264/HEVC/AAC implementation is licensed for distribution.
- Line drawn: no further codec candidates are added to the roadmap until this benchmark reports.

## Added 2026-11-09 15:01 (owner, via ChatGPT) â€” final additions; candidate list now closed until results
- VC-2 / Dirac Pro (BBC, FFmpeg native vc2 encoder) in the pro-intermediate comparison vs CineForm / DNxHR / FFV1 (+ editor import check). MJPEG via libjpeg-turbo as simple intermediate/proxy. VP8: note only (WebM legacy compatibility).
- Loop-aware / shared decoding: today the EXPORT graph already decodes a source once per scene and splits it to every panel using it (sceneGraph.ts `split=`), and previews use proxies. Measure what's left: same source at different offsets/loops, across scenes, and in live PREVIEW playback (decoded-frame cache keyed by source+timestamp+decode settings, segment cache for repeated loops). Benchmark vs current on real 16â€“40-panel loop-heavy projects before building.
