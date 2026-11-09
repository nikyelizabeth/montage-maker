# Pro readiness 1.6.9 (QB-music-pro-readiness-1) — partial

Hardware: this PC, Windows 11 Home 10.0.26300, Intel i9-10900K (10 cores / 20 threads). Internal results only. Anything not listed is **untested**, never zero.

## R1 Long capture through the shipped writer (cp1) — measured

`planning/app/checks/qb-long-capture.mjs` (`MM_TEST_STREAM_RECORDING=1` starts the service with `--stream-test-recording`, test hooks only, so pulled frames leave the service queue as in production instead of the 64 MiB test sink).

| Item | Value |
|---|---|
| Sample rate / buffer | 48 kHz / service null clock, real-time paced (no physical device) |
| Tracks / plugins / voices | 2 armed inputs / 0 / 0 |
| Duration | 601.66 s wall, 601.86 s captured (28 889 088 frames per input) |
| Lost / dropped frames / xruns | 0 / 0 / 0 |
| Clips | 2, both 28 889 600 frames (status before Stop 28 889 088; +512 frames from the final drain) |
| Result | 8/8 pass (the first run on a stale build stopped at 174.79 s, the old test-sink cap) |

CPU % and process RAM during this capture were not sampled (renderer heap sampling in the JSON is unavailable in this Electron build): **unknown**.

## R2 `soak:rt` 256/512 deadline misses (cp2) — cause found: pacing artefact

`mm-rt-test.exe soak 60`, 16 tracks sine + loop, 48 kHz, this PC.

| Frames | Legacy pacer (`sleep_for(1 ms)`) misses | High-resolution waitable timer misses | callback overruns | CPU avg (legacy / new) |
|---|---|---|---|---|
| 64 | 0 | 2 | 0 / 0 | 1.74 % / 1.78 % |
| 256 | 5918 | 0 | 0 / 0 | 1.86 % / 1.55 % |
| 512 | 998 | 0 | 0 / 0 | 1.91 % / 1.52 % |
| 1024 | 0 | 0 | 0 / 0 | 1.80 % / 1.51 % |

Cause: the soak's own wake-up jitter, not the engine. `sleep_for(1 ms)` averages 1.8–1.9 ms here (max 2.6–3.1 ms), so a late wake accumulates against a 5.3 / 10.7 ms period; the engine reports 0 callback overruns and ~1.5–1.9 % CPU in both modes. The soak now paces with a high-resolution waitable timer (`npm run soak:rt`); `npm run soak:rt:legacy` keeps the old pacer for comparison. Open: 2 misses at 64 frames with the new pacer (CPU peak 32.8 %, single 60 s run) — not yet reproduced or explained.

## Not done in this task so far (untested)

R6/R8 and the rest: 1-hour soak at 128 / 64 samples on a device, 32 / 64-track projects with instruments and effects, dynamic add/remove during playback, repeated seek/loop, device disconnect/reconnect, repeat export hash on the 32-track project. `planning/hw.ps1 soak-rt` has no duration argument and the script may not be edited by agents.
