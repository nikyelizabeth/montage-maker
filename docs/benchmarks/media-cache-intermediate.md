# Mirage media cache and intermediate — Stage 1 benchmark (RESEARCH-mirage-media-cache-and-intermediate, 3514k)

Date: 2026-11-11. Agent: claude-opus. Status: Stage 1 measured; Stage 2–4 are recommendations only. Nothing shipped, no
export format, default or project format changed.

## Question
Can a Mirage-specific, frame-addressable intermediate/cache beat existing formats in Mirage's real workflows (scrub incl.
backwards, frame-accurate seek, repeated renders, effect caching, alpha, 10/12/16-bit + HDR, crash-safe partial renders,
music-to-picture playback without hurting the audio engine)? Writing our own H.264/HEVC/AV1 encoder is out of scope.

## Short answer
- **No new format is justified (Stage 3: not now).** Existing, documented formats cover each requirement: lossless 8-bit
  with alpha (UT Video RGBA, QOI, PNG), 10/12-bit (FFV1, MagicYUV, CineForm 12-bit RGBA), float/HDR (OpenEXR half),
  every candidate below is intra-only (frame-addressable), and FFV1 slice CRC / per-frame image files give corruption
  detection.
- **Audio-engine headroom: no win available.** With an 8-track song (EQ, compressor, reverb) on the realtime null clock,
  16 looping `<video>` proxy panels or 16 realtime UT Video decoders beside the app leave the engine at 0 overruns, 0 late
  commands, 0 missing frames, 0 xruns (cpuPeak ≤ 1.8 %). The native engine process is already isolated from preview decode.
- **Multi-panel playback: today's H.264 proxy is the cheapest to decode.** 25 parallel 540p decoders run at ≥ 158 fps each
  (5× realtime) with ~4 MB/s of reads; lossless caches need 100–700 MB/s for the same 25 panels, and FFV1 / CineForm /
  zstd-RGBA drop below realtime at 25 panels.
- **Scrub/seek: promising but not proven in the app.** An in-process frame cache (MMFC prototype: zstd per frame + index +
  CRC) fetches any 1080p frame in 4 ms (yuv420p) / 18 ms (RGBA) median, forwards, backwards and random alike. FFmpeg
  per-process fetches of the current proxy take ~45 ms after subtracting process start-up. The methods differ, and the
  app's real scrub path (Chromium `<video>` seek) was not measured, so this is **not** yet a "measurable win" under the
  manager's Stage 2 rule. **3514kb measured it in the app (section 6): the `<video>` proxy shows the new frame in ~3 ms
  (p95 ≤ 5.1 ms), and MMFC is ~6.5× slower at p95. A frame cache for scrubbing is not justified.**
- **The measured win is in the export graph, not a format:** for 16 panels sharing one source, scaling once before the
  split cuts CPU 3.3× (2.39 s → 0.73 s), and a decoded loop-segment cache cuts it ~20× against decoding the same loop
  per panel (1.77 s → 0.09 s; peak RSS 909 → 84 MB). Proposed to the render-graph planner (3514n) in
  `planning/replan/proposed-tasks/PROPOSED-export-shared-scale-and-loop-segments.md`.

## Method
- Tool: `npm run cache:bench -- --part <codecs|seek|panels|share>` (`planning/app/checks/cache-bench.mjs`, prototype only)
  and `npm run codec:interop -- --headroom --cases …` (`planning/app/checks/codec-headroom.mjs`, two multi-panel cases added).
- Binary: the self-built `vendor/ffmpeg/ffmpeg.exe` (FFmpeg 6.1 libs, `--extra-version=montage-mirage`). Node v24.17.0
  (`zlib.zstdCompressSync` + `zlib.crc32` built in).
- Machine: Intel i9-10900K (20 threads), 32 GB RAM. **Not a QUIET run** (lane B may have been active), so numbers are indicative.
- Source: `testsrc2` 1920×1080 30 fps, 4 s (120 frames), stored as an FFV1 4:4:4 10-bit reference. Two content
  types: **noisy** (temporal noise `alls=6`, a worst case for lossless) and **clean** (`noise 0`, close to graphics and
  title content). Quality: SSIM/PSNR against the reference in 4:4:4 10-bit, so chroma subsampling and 8-bit
  quantisation count. "inf" = bit-exact in that plane.
- Decode CPU and memory: ffmpeg `-benchmark` (utime+stime / rtime = cores used; maxrss = peak RSS).
- Raw JSON/MD: `planning/reports/cache-bench-{codecs-1080p,codecs-1080p-noise0,seek-1080p,panels-540p,share-540p}.{json,md}`,
  `planning/reports/codec-{cache-multipanel,cache-16video-rerun,cache-utv16}.{json,md}`.
- Encode-speed caveat: noisy rows near 25–42 fps are capped by decoding the FFV1 reference (49 fps), so treat them as
  lower bounds. The clean run is not capped as much (FFV1 reference decodes at 169 fps).

## 1. Size, speed, quality, CPU, memory (1080p30, 120 frames)

### Noisy content (worst case)
| Candidate | Mbit/s | Enc fps | Dec fps | Dec cores | Dec peak MB | SSIM Y | PSNR Y dB | Alpha | Notes |
|---|---|---|---|---|---|---|---|---|---|
| H.264 proxy (current, crf26 g12 420) | 4.8 | 40.5 | 821 | 9.8 | 165 | 0.852 | 36.2 | no | lossy, long-GOP (g12) |
| VP9 alpha proxy (current, crf30 g12) | 24.4 | 31.0 | 305 | 4.6 | 103 | 0.877 | 38.2 | yes* | *native vp9 decoder drops alpha (libvpx keeps it) |
| H.264 all-intra crf18 fastdecode | 88.5 | 41.2 | 694 | 13.4 | 168 | 0.942 | 41.0 | no | |
| MJPEG q3 422 (native) | 75.5 | 42.5 | 160 | 1.1 | 37 | 0.911 | 39.6 | no | single-threaded decode |
| UT Video 420 8-bit | 398 | 42.6 | 754 | 7.6 | 156 | 1 | inf | no | lossless |
| UT Video RGBA 8-bit | 833 | 40.1 | 298 | 9.0 | 348 | 0.958 | 42.0 | yes | lossless (8-bit RGB) |
| MagicYUV 422 10-bit | 531 | 41.3 | 551 | 7.1 | 136 | 1 | inf | no | decoded as 8-bit 422 here |
| FFV1 444 10-bit slices16 | 832 | 28.1 | 49 | 14.3 | 338 | 1 | inf (all planes) | no** | slice CRC; **yuva formats exist |
| FFV1 420 8-bit coder1 | 365 | 26.8 | 84 | 12.1 | 164 | 1 | inf | no | |
| CineForm high 422 10-bit | 265 | 26.4 | 48 | 2.2 | 540 | 0.981 | 46.1 | no | |
| CineForm film3 RGBA 12-bit | 821 | 22.2 | 23 | 2.4 | 1007 | 0.962 | 42.4 | yes | |
| DNxHR SQ 422 8-bit (internal only) | 146 | 27.1 | 415 | 9.3 | 168 | 0.940 | 41.1 | no | |
| DNxHR HQX 422 10-bit (internal only) | 220 | 25.9 | 316 | 10.2 | 302 | 0.973 | 44.7 | no | |
| VC-2 / Dirac Pro 422 10-bit 200M | 200 | 13.7 | 42 | 2.6 | 93 | 0.919 | 37.4 | no | |
| QOI RGBA sequence | 872 | 40.0 | 281 | 7.0 | 344 | 0.958 | 42.0 | yes | lossless (8-bit RGB) |
| PNG RGB sequence (level 1) | 839 | 35.6 | 259 | 12.5 | 193 | 0.958 | 42.0 | no | |
| OpenEXR half zip1 / zip16 / rle | 1971 / 1871 / 2987 | 15 / 13 / 14 | 104 / 115 / 109 | 8.8 / 8.9 / 2.8 | ~930–1009 | 0.964 | 42.6 | n/a | float; PIZ/DWA not encodable in FFmpeg |
| AV1 all-intra libaom cpu8 crf20 10-bit | 14.2 | 11.6 | 90 | 5.4 | 126 | 0.869 | 38.3 | no | |
| AV1 all-intra SVT-AV1 p10 crf20 | 64.8 | 10.0 | 20 | 2.4 | 220 | 0.927 | 40.7 | no | decoded by libaom (no dav1d) |
| JPEG 2000 native lossless 422 10-bit | 725 | 12.3 | 14 | 11.7 | 818 | 0.9999 | 61.0 | no | note-only; 97 CPU-s to decode 4 s |
| Raw yuv422p10 / RGBA (NUT) | 1991 | 37–40 | 251–268 | 1.1 | 51 | – | – | RGBA yes | uncompressed baseline |
| **MMFC zstd-1 RGBA** (prototype) | 851 | 26.8 (1 core) | 58 (1 core) | 1 | – | 0.958 | 42.0 | yes | bit-exact vs input, CRC/frame |
| **MMFC zstd-1 yuv420p** | 223 | 153 (1 core) | 223 (1 core) | 1 | – | 1 | inf | no | 3.3:1 |
| **MMFC zstd-1 yuv422p10le** | 738 | 43.5 (1 core) | 84 (1 core) | 1 | – | 1 | inf | no | |
| HAP / HAP Alpha / HAP Q | – | – | – | – | – | – | – | – | **not in build** (needs `--enable-libsnappy`) |
| JPEG XL (libjxl) lossless / d1 | – | – | – | – | – | – | – | – | **not in build** (needs `--enable-libjxl`) |

### Clean content (graphics, titles, screen-like)
| Candidate | Mbit/s | Enc fps | Dec fps | Dec cores | PSNR Y dB |
|---|---|---|---|---|---|
| H.264 proxy (current) | 4.5 | 96.5 | 669 | 7.5 | 41.0 |
| H.264 all-intra crf18 | 19.6 | 110 | 959 | 10.6 | 53.1 |
| MJPEG q3 | 29.5 | 114 | 260 | 1.1 | 50.1 |
| UT Video 420 / RGBA | 141 / 331 | 120 / 86 | 1020 / 327 | 5.5 / 8.1 | inf / 52.0 |
| FFV1 444 10-bit / 420 8-bit | 82 / 43 | 87 / 103 | 169 / 319 | 13.4 / 13.5 | inf / inf |
| CineForm high 422 10 / film3 RGBA 12 | 87 / 203 | 81 / 48 | 137 / 72 | 4.9 / 5.1 | 58.7 / 52.2 |
| DNxHR SQ / HQX | 146 / 220 | 87 / 89 | 574 / 441 | 7.8 / 7.5 | 60.9 / 76.5 |
| QOI RGBA / PNG RGB | 117 / 90 | 113 / 115 | 565 / 760 | 9.7 / 11.0 | 52.0 |
| AV1 all-intra libaom | 11.4 | 13 | 106 | 4.8 | 52.4 |
| **MMFC zstd-1 RGBA** | **81.5** | 143 (1 core) | 127 (1 core) | 1 | 52.0 (bit-exact RGBA) |
| **MMFC zstd-1 yuv420p** | **34.7** | 340 (1 core) | 342 (1 core) | 1 | inf |
| **MMFC zstd-1 yuv422p10le** | 73 | 143 (1 core) | 134 (1 core) | 1 | inf |

Reading: on clean content a zstd frame cache is the smallest **lossless RGBA-with-alpha** option measured (81.5 Mbit/s
against QOI 117, UT Video RGBA 331), on one core per stream. On noisy camera-like content it gains little (2.3:1 RGBA)
and FFV1/UT Video are as good or better. zstd-3 adds 1–20 % size reduction for about 2× the encode time. deflate-1 is
worse than zstd-1 on every axis.

## 2. Frame-accurate seek (1080p, ms; median / p95)
FFmpeg rows: one process per fetch (`-ss t -i file -frames:v 1`) minus the empty-spawn baseline (24.5 ms). They still
include open + probe + thread-pool start, which is why FFV1 (16 slices) and CineForm look slow. MMFC rows run in-process
(index lookup + read + CRC + decompress). Forward = step +1 from mid-clip, backward = step −1, random = 12 seeded positions.

| Candidate | forward | backward | random |
|---|---|---|---|
| H.264 proxy (current, g12) | 44 / 55 | 52 / 63 | 45 / 56 |
| VP9 alpha proxy (current) | 111 / 114 | 127 / 154 | 113 / 154 |
| H.264 all-intra | 74 / 85 | 69 / 71 | 70 / 78 |
| MJPEG q3 | 7 / 23 | 7 / 8 | 7 / 11 |
| UT Video 420 / RGBA | 33 / 35 · 86 / 100 | 33 / 43 · 85 / 92 | 34 / 39 · 81 / 89 |
| FFV1 420 | 246 / 247 | 246 / 255 | 245 / 253 |
| CineForm high | 366 / 373 | 375 / 394 | 371 / 380 |
| DNxHR SQ | 58 / 98 | 47 / 54 | 48 / 63 |
| QOI RGBA (one file per frame) | 41 / 45 | 41 / 45 | 42 / 46 |
| AV1 all-intra libaom | 93 / 98 | 95 / 105 | 96 / 107 |
| **MMFC zstd-1 RGBA** (in-process) | 18.7 / 20.7 | 18.5 / 21.6 | 17.9 / 24.1 |
| **MMFC zstd-1 yuv420p** (in-process) | 4.4 / 7.0 | 4.6 / 5.8 | 4.0 / 6.1 |
| **MMFC zstd-1 yuv422p10le** (in-process) | 16.5 / 24.4 | 17.9 / 20.7 | 16.1 / 21.3 |

Backward is barely slower than forward even for the g12 proxy, because each FFmpeg fetch decodes from the previous
keyframe (≤ 11 frames). The real question is the app's `<video>` seek and frame-step-back latency, which this
command-line method cannot measure → follow-up 3514kb.

## 3. Multi-panel playback (540p = proxy size, N parallel all-out decoders, one thread each)
| Candidate | 4 | 9 | 16 | 25 panels (min stream fps; realtime = ≥ 30) | reads at 25 (MB/s) |
|---|---|---|---|---|---|
| H.264 proxy (current) | 1047 | 409 | 227 | **159** | 4 |
| VP9 alpha proxy (current) | 284 | 227 | 193 | 127 | 23 |
| H.264 all-intra | 361 | 300 | 229 | 147 | 69 |
| MJPEG q3 | 528 | 412 | 318 | **225** | 69 |
| UT Video 420 | 509 | 382 | 245 | 139 | 318 |
| DNxHR SQ | 361 | 318 | 263 | 172 | 114 |
| CineForm high | 145 | 76 | 42 | 29 (**not realtime**) | 223 |
| FFV1 420 | 40 | 36 | 31 | 21 (**not realtime**) | 298 |
| MMFC zstd-1 yuv420p (worker threads) | 424 | 223 | 124 | 67 | 198 |
| MMFC zstd-1 RGBA (worker threads) | 177 | 85 | 47 | 29 (**not realtime**) | 683 |

Reads came from the OS file cache (the same file 25 times), so the "reads" column is the required bandwidth, not a measured
disk result. A real 25-panel lossless cache needs an SSD sustaining 100–700 MB/s. The H.264 proxy needs ~4.

## 4. Audio-engine headroom during playback (in the isolated app)
8 stereo WAV stems with EQ + compressor (+ reverb on 4), realtime null clock, 30 s per case, not QUIET:

| Case | Played s | overruns | late | missing | xruns | cpuPeak | rAF gaps > 50 ms | `<video>` frames / dropped |
|---|---|---|---|---|---|---|---|---|
| none | 29.99 | 0 | 0 | 0 | 0 | 0.9 % | 0 | – |
| 1 × H.264 proxy `<video>` | 29.60 | 0 | 0 | 0 | 0 | 0.6 % | 1 (worst 71 ms) | 968 / 0 |
| **16 × H.264 proxy `<video>`** (offsets 0.25 s) | 30.01 | 0 | 0 | 0 | 0 | 0.6 % | 0 (rAF rate 257 → 131 Hz) | 15695 / 0 |
| **16 × UT Video decoders at realtime** | 30.01 | 0 | 0 | 0 | 0 | 1.8 % | 0 | – |

The first 16-video attempt lost the app's debug connection ("fetch failed"), which also failed the case after it. Its
"none" baseline had advanced only 0.37 s. An immediate re-run passed cleanly. Cause unknown; 1 failure in 2 runs →
the follow-up 3514kb re-runs it 3× and records the app log. **3514kb (2026-11-11): 3 of 3 re-runs passed with no
connection loss** (none + 16 × `<video>`, 30 s each: 0 overruns / late / missing / xruns, 15685–15689 frames with 0 dropped,
worst rAF gap 25–33 ms; planning/reports/codec-headroom-3514kb-r1..r3.md). The failure did not recur, so there was no app
log to attach. It stays an unexplained one-off. Real-device (Scarlett Solo 3rd gen) results for single-stream
decode are in 3514ec3c (0 overruns); 16-panel loads on the real device are untested.

## 5. Shared and loop-aware decoding (16 panels of ONE 540p source, 5 s output, 4×4 grid of 240×134)
| Case | wall ms | CPU s | peak RSS MB |
|---|---|---|---|
| 16 independent decodes, offsets i×0.25 s | 1084 | 5.31 | 922 |
| 1 decode + split 16, scale per panel (today's export shape) | 435 | 2.39 | 127 |
| 1 decode + **1 scale** + split 16, offsets i×0.25 s (frames held in graph) | 161 | 0.73 | 91 |
| 1 decode of a 1 s loop + loop filter (segment cache), split 16 | 76 | 0.09 | 84 |
| 16 decodes of the same 1 s loop (`-stream_loop`) | 703 | 1.77 | 909 |

Today's export already shares the decode (`src/main/sceneGraph.ts` splits each source once per scene and trims per lane).
What remains: (a) scale once before the split when panels of a source share a size; (b) decode a looping segment once
and repeat it (`loop` filter / segment cache) instead of re-decoding; (c) the same idea across scenes and in preview. Holding
offset frames costs memory: about 3.1 MB per held 1080p 4:2:0 frame (a 3.75 s spread = ~350 MB). Scaling before the split
keeps that small (here 91 MB).

## 6. In-app scrub latency: `<video>` proxy vs MMFC frame cache (3514kb, 2026-11-11)
Run: `npm run cache:bench -- --part scrub` (planning/app/checks/scrub-latency.mjs). Isolated app (lib/fresh.mjs), 8 s
1080p30 testsrc2 + noise 6, 3 rounds; forward / backward step 30 steps per round, random 12 seeded positions per round,
2 s backward drag = 60 targets at 30/s without waiting. Shown in a 960×540 overlay in the app window. Not QUIET → indicative;
two full runs agreed within ~3 ms. Data: planning/reports/scrub-latency-video.json, scrub-latency-mmfc.json, scrub-latency.md.
- `<video>`: H.264 made with the exact `proxies.ts` args (PROXY_SHORT 540, and 1080 for the 1080p row). Timed from
  `currentTime =` to `requestVideoFrameCallback`.
- MMFC: zstd-1 per frame + index + crc32 (the 3514k prototype). Each request is served by a harness-only 127.0.0.1 server
  (read + CRC + decompress, nothing cached) → `fetch` → draw (yuv420p: `VideoFrame` I420 + `drawImage`; rgba:
  `putImageData`) → first `requestAnimationFrame` after the draw. CSP is bypassed only in the harness session.

| Path (ms, median / p95) | forward step | backward step | random seek | drag (shown %) |
|---|---|---|---|---|
| `<video>` H.264 proxy 540p | 3.1 / 4.8 | 3.1 / 5.1 | 2.7 / 5.0 | 3.1 / 4.8 (100 %) |
| `<video>` H.264 1080p | 2.9 / 4.9 | **3.0 / 4.9** | 2.9 / 4.5 | 3.5 / 5.1 (100 %) |
| MMFC yuv420p 540p | 6.9 / 26.9 | 6.7 / 26.8 | 6.7 / 22.7 | 8.2 / 28.8 (100 %) |
| MMFC yuv420p 1080p | 14.1 / 32.4 | **11.6 / 31.9** | 11.6 / 27.2 | 12.6 / 30.1 (100 %) |
| MMFC rgba 540p | 13.5 / 29.5 | 14.7 / 35.6 | 11.4 / 28.0 | 13.4 / 33.5 (100 %) |
| MMFC rgba 1080p | 32.3 / 48.3 | 32.0 / 50.6 | 32.5 / 46.7 | 32.0 / 50.0 (100 %) |

Every shown frame was the requested frame. The only misses: 2 of 36 random `<video>` seeks per size timed out, and both
were repeat targets (the frame already on screen, so no new frame is presented).
Where MMFC time goes at 1080p yuv420p: server read + CRC + zstd ≈ 3 ms, loopback transfer of 3.1 MB ≈ 7–8 ms, draw ≈ 1 ms,
plus the wait for the next rendering step. The decompress step alone takes about as long as the whole `<video>` path
(Chromium decodes the H.264 proxy in hardware and shows the new frame within ~3 ms, backward steps included). A zero-copy IPC
transport would cut the transfer time but not the decompress time, so a ≥ 2× win is out of reach even with a faster transport.

**Decision row — "MMFC beats `<video>` proxy p95 backward-step latency by ≥ 2× at 1080p": NO.** `<video>` 4.9 ms vs best
MMFC 31.9 ms. MMFC is about 6.5× *slower*, and slower in every pattern and size. → **Stage 2 frame cache not justified**
for scrubbing. No Stage 2 build tasks are proposed.

## Side finding (not a product bug)
`xstack` in this FFmpeg build crashes (exit 0xC0000374, heap corruption) when a 4:2:0 tile starts at an odd y offset
with odd-height tiles (13+ tiles of 240×135; 12 pass). The app is not exposed: `src/shared/montage/layouts.ts` keeps
every cell size and offset even, and the export uses `layout=` (not `grid=`). The bench now uses even tiles too.

## Stage 2 recommendation — Mirage media cache (internal only)
Design target (owner 14:59): separate representations, each for one job, built from documented and replaceable parts:
1. **Original**: never touched.
2. **Editing proxy**: keep today's 540p H.264 (cheapest multi-panel decode, ~1 MB/s per panel). Its publicRoute
   (`codecBackends.ts`: "mjpeg/ffv1 proxy") is backed by data: MJPEG q3 is the best non-H.264 proxy (fastest 25-panel
   decode, 7 ms fetch, 30–75 Mbit/s). FFV1 is too slow to decode for 16+ panels.
3. **Frame cache (scrub / effects / repeated renders)**: candidate MMFC-style container (zstd per frame + index + CRC +
   manifest with timing and colour). Lossless, bit-exact, one core per stream, 4–18 ms frame fetch. Build it **only if**
   3514kb shows the app's scrub path wins (≥ 2× lower p95 backward-step latency than the `<video>` proxy, measured in the
   app). Keep the frame codec swappable (zstd ↔ LZ4 ↔ QOI per frame).
4. **Lossless intermediate (render pieces, resumable exports, studio exchange)**: FFV1 (10-bit, slice CRC) for archival
   and correctness. UT Video / MagicYUV when decode speed matters. CineForm 12-bit RGBA when alpha + > 8-bit is needed.
   No new format.
5. **Delivery encoder**: via the 3514d backend registry (unchanged).
Native editing speed does not depend on which H.264/HEVC/AAC implementation is licensed for distribution: proxies can move
to MJPEG/UT Video and the frame cache uses no patent-pool codec.

**Manager rule check:** Stage 2 is approved only on a measurable scrub/seek or audio-headroom win. Headroom: none.
Scrub/seek: measured in the app by 3514kb (section 6): the `<video>` proxy is ~6.5× faster at p95 →
**Stage 2 frame cache not justified; no Stage 2 build tasks.** The export-graph win (section 5) goes to the render-graph
planner as a proposal.

## Stage 3 — a real "Mirage Intermediate" format
**Not justified.** Section 1 shows existing formats meet every requirement. The prototype's advantages (in-process frame
addressing, per-frame CRC, no codec dependency) belong to a cache implementation, not a user-facing format. If a
render-package concept is pursued later (manifest + frame index + FFV1/UT Video segments + PCM/FLAC audio + checksums and
resume state), it should wrap existing codecs. That would go to the owner as a batched proposal (new user-facing format).

## Stage 4 — compliance (three categories). Verified = checked in this repo; everything else is **unverified**
(no web access in this session; to be confirmed in the legal-review packet 3495f3).
| Component | Copyright / licence | Patents | Trademarks |
|---|---|---|---|
| zstd (Node built-in zlib) | BSD-3 or GPLv2 dual (unverified); ships inside Node/Electron already | none known (unverified) | "Zstandard" name, Meta |
| LZ4 | BSD-2 (unverified); not installed here, untested | none known (unverified) | – |
| QOI | MIT (unverified); FFmpeg native encoder used | none known (unverified) | – |
| FFV1 / UT Video / MagicYUV (FFmpeg implementations) | part of our FFmpeg build (GPL build, owner option A, verified in CURRENT-RULES) | FFV1 is IETF RFC 9043, no known claims (unverified); UT Video / MagicYUV none known (unverified) | "Ut Video", "MagicYUV" names of their authors |
| CineForm (FFmpeg cfhd) | FFmpeg; GoPro's SDK was open-sourced (Apache-2.0/MIT, unverified) | SMPTE VC-5; GoPro patent position unverified | "CineForm" GoPro trademark |
| DNxHR (FFmpeg dnxhd) | FFmpeg | SMPTE VC-3; possible Avid patents (unverified) → **internal only** | "DNxHR" Avid trademark |
| VC-2 / Dirac Pro | FFmpeg | SMPTE ST 2042; BBC royalty-free intent (unverified) | "Dirac" BBC |
| MJPEG (FFmpeg native) | FFmpeg | baseline JPEG patents believed expired (unverified) | – |
| OpenEXR | FFmpeg exr encoder; OpenEXR library BSD-3 (unverified) | none known (unverified) | "OpenEXR" ASWF |
| HAP | not in build; Vidvox HAP BSD-2 + Snappy BSD-3 (unverified) | S3TC/DXT patents believed expired (unverified) | "HAP" Vidvox |
| JPEG XL | not in build; libjxl BSD-3 + patent grant (unverified) | Google/Cloudinary royalty-free grant (unverified) | "JPEG XL" JPEG committee |
| AV1 all-intra | in build (libaom, SVT-AV1) | AOM royalty-free licence; third-party pool claims exist (unverified); **not presented as risk-free** (owner 13:23) | "AV1" AOM |
| JPEG 2000 | FFmpeg native | Part 1 intended royalty-free (unverified) | – |
| Basis Universal / KTX2 | not installed, untested | Apache-2.0 (unverified) | – |

## Untested (and why)
- HAP / HAP Alpha / HAP Q: encoder not in our FFmpeg build (no libsnappy). HAP's real value is GPU (DXT) decode, and
  Chromium `<video>` cannot play it, so it needs a WebGL/WebGPU texture path (WebGPU is a gated migration). Deferred to
  the Live/VJ studio work; adding libsnappy to the FFmpeg build is a separate build task.
- JPEG XL: libjxl not in build. Basis Universal / KTX2: no encoder installed.
- GPU use and GPU memory: no GPU-decoded candidate was available.
- 4K, HDR (PQ/HLG) round trips, 12/16-bit beyond CineForm 12-bit and EXR half: not run this session.
- Real disk bandwidth (reads were OS-cached). Real-device 16-panel headroom. (In-app `<video>` seek latency: measured
  in section 6.)
  QUIET-mode repeat.

## Promotion rule outcome (owner 14:54: "enters the roadmap only if it measurably beats an existing solution")
| Candidate | Beats current in a real workflow? | Outcome |
|---|---|---|
| MMFC zstd frame cache | in the app (3514kb, section 6): 1080p backward-step p95 31.9 ms vs 4.9 ms for the `<video>` proxy | **not justified for scrub; not built** |
| Shared scale + loop segment cache (export graph) | 3.3× / 20× less CPU, 10× less RSS (section 5) | **propose to 3514n render graph** |
| MJPEG proxy | best non-H.264 multi-panel decode; larger files | keep as the licensing fallback for proxies |
| UT Video / FFV1 / CineForm / DNxHR / VC-2 / EXR / QOI / AV1 all-intra / J2K | no win over current preview; useful as intermediates | no new roadmap item |
| HAP, JPEG XL, Basis/KTX2 | untested (not in build) | deferred, see above |
