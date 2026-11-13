# Video playback / scrub / export budget (proposed, warn-only)

Measured 2026-11-12/13 by `planning/app/checks/video-budget.mjs` (PERF-video-playback-budget). Built app, isolated data, real GPU, no QUIET file present but no other app was started by this session (treat numbers as near-QUIET; re-run under `planning/QUIET` for authoritative values).

**Machine:** Intel Core i9-10900K @ 3.70 GHz (20 threads), 31.9 GB RAM, NVIDIA GeForce RTX 4080 (driver 32.0.16.1088), Windows 11 10.0.26300, Node 24.17.0, self-built FFmpeg (vendor/ffmpeg).

## How to run
```
powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/video-budget.mjs [--only 1080-h264,4k-av1] [--quick] [--no-open] [--no-export] [--hwdec off]
npm run bench:budgets -- planning/reports/video-budget-*.json --profile video
```
Results go to `planning/reports/video-budget-<hwdec|swdec>[-quick][-<only>].json`. Clips are generated into `%TEMP%\mm-video-budget` (testsrc2 + noise, 10 s, 30 fps; x264/x265 ultrafast, SVT-AV1 preset 10). `bench:budgets` accepts several result files and merges them worst-case; the `video` profile is **warn-only** (a miss prints `WARN`, exit code stays 0).

## What is measured (and its definition)
| Measurement | Definition |
|---|---|
| Dropped frames/min | Distinct frames drawn by the Preview loop during 6 s of 1x playback (after 1.5 s warm-up) vs frames the media clock advanced; the proxy is waited for first. |
| Scrub latency | `engine.seek(t)` -> `settled()` -> next `requestAnimationFrame`, 60 seeded random seeks (this is "frame on screen" as the engine reports it, not a pointer-event measurement). |
| Shuttle | 2x/4x forward and 1x/2x reverse (the rates behind J/K/L): distinct frames per wall second, media seconds per wall second and the worst gap between render calls. |
| Export | Whole 10 s project exported through the job queue; seconds and x realtime. |
| Open | Open IPC (`window.api.openProject`, read + parse + validate) for 1 / 180 / 720-scene timelines (10 s, 30 min, 2 h). The helper's full restart-and-open (~10.1 s) is dominated by fixed waits in `lib/fresh.mjs` and is **not** a product number. |
| Memory | Sum of `electron.exe` working sets after playback (all Electron processes on the PC) + JS heap. |

## Results (hardware decode on)
| Clip | Dropped/min | Scrub p50 / p95 / max ms | Worst shuttle gap ms | Proxy ready (10 s clip) | Export (own codec) |
|---|---|---|---|---|---|
| 1080p H.264 | 0 | 11.2 / 15.6 / 16.4 | 7.7 | cached (2 ms) | 1.88x |
| 1080p HEVC | 0 | 11.1 / 15.7 / 16.5 | 10 | cached (4 ms) | 4.93x |
| 1080p AV1 | 0 | 13.5 / 17.7 / 19.6 | 7.9 | 0.5 s | 3.96x |
| 4K H.264 | 0 | 13.3 / 19.5 / 19.9 | 12.8 | cached (4 ms) | **2.17x** (was 0.56x; PERF-4k-export-speed) |
| 4K HEVC | 0 | 14.6 / 18.9 / 19.9 | 8.8 | cached (1 ms) | **2.18x** (was 0.52x; PERF-4k-export-speed) |
| 4K AV1 | 0 | 11.4 / 15.9 / 19 | 12.6 | **12.8 s** | **0.54x** (was 0.36x; SVT-AV1 bound, WARN ok) |

1080p clips additionally exported to all three formats: H.264 1.88x, HEVC 4.4-4.9x, AV1 3.6-4.4x (an AV1 source to H.264 was 1.3x). The first export in a fresh app includes warm-up.

Shuttle: every rate reached its target (2x = 60 distinct frames/s, 4x = 120, reverse 1x = 30, reverse 2x = 60) on all six clips.

Open IPC: 1 scene 4 ms, 30 min (180 scenes) 7-54 ms, 2 h (720 scenes) 15-61 ms. Settled immediately after load (first scene only).

Memory: 819-863 MiB summed `electron.exe` working set, JS heap about 30 MiB.

Hardware decode off (`--disable-accelerated-video-decode`): 1080p H.264 scrub p95 18 ms; 4K HEVC scrub p50 31.5 / p95 51.3 / max 66.9 ms; 0 dropped frames, shuttle unchanged.

## Important limits of these numbers
- Preview video playback **always uses the 540p H.264 proxy** (`needsProxy`: every non-image). So 1080p and 4K sources play and scrub identically once the proxy exists; the 4K cost shows up in proxy creation and export, not in playback. "Proxies off" is not a product mode: **not applicable / not measured**. Source-direct playback is untested.
- A first run measured 4K AV1 while the proxy was still being transcoded (0.8 fps, scrub 3 s). That was a harness fault (it did not wait for the proxy) and is discarded; the harness now waits for the proxy (`proxyReady`, up to 180 s) and reports the wait.
- Test clips are synthetic (no audio, one clip repeated), 10 s. Long real footage, many simultaneous panels and effects are not covered.
- One run per cell except 4K HEVC scrub (p95 15.7 ms in one run, 35.6 ms in another), i.e. run-to-run variance up to 2x on p95.

## Proposed budgets (profile `video` in budgets.json, warn-only)
| Metric | Budget | Worst measured | State |
|---|---|---|---|
| Dropped frames/min, 1x, all six clips | 0 | 0 | ok |
| Scrub p95 (hw decode) | < 50 ms | 35.6 | ok |
| Scrub p95 (sw decode) | < 50 ms | 51.3 | ok within 10% tolerance (marginal) |
| Shuttle worst gap | < 33 ms | 10 | ok |
| Proxy ready for a 10 s source | < 5 s (0.5x realtime) | 10.6 s (4K AV1) | **WARN** |
| Export, 1080p | >= 1.5x realtime | 1.32 (AV1 source to H.264) | **WARN** |
| Export, 4K | >= 1.0x realtime | H.264 2.17x / HEVC 2.18x ok; AV1 0.54x (SVT-AV1) | **WARN** (AV1 only; manager: may stay WARN) |
| Open IPC, 2 h / 720 scenes | < 3 s | 61 ms | ok |
| Memory (all electron.exe) | < 1200 MiB | 841 | ok |

Budgets are proposals chosen with headroom over the numbers above; promote them to enforcing only after a QUIET re-run.
