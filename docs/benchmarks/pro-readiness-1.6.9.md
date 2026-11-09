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

## R2 1-hour soak, 48 kHz, 16 tracks sine + loop, engine paced by the high-resolution timer (QB-music-pro-readiness-2 cp1)

`npm run soak:rt:1h128` / `soak:rt:1h64` (`mm-rt-test.exe soakbuf 3600 <buffer>`), one after the other, this PC (i9-10900K), no audio device (engine driven by the test pacer), other agent work possibly running on the PC (not controlled).

| Buffer | Deadline misses (xruns) | Callback overruns | CPU avg | CPU peak | Working set start / max / end | Late commands |
|---|---|---|---|---|---|---|
| 128 | 46 | 6 | 1.64 % | 202.44 % | 13.0 / 13.4 / 7.8 MB | 0 |
| 64 | 466 | 44 | 1.93 % | 2033.72 % | 13.0 / 13.4 / 4.6 MB | 0 |

Reading: **not a clean pass.** CPU average is tiny, but the peak means single blocks took 2x (128) and 20x (64) their period; misses arrive in bursts (128: 14 in the first 10 min, 25 in the next 10, then 3 more over 40 min; 64: 100 / 214 / 66 / 38 / 21 / 27 per 10 min). That pattern fits OS scheduling stalls of the test process on a busy shared machine (the 20-30 min window coincides with other lane activity) rather than an engine cost, but this was **not proven**: no isolated rerun and no stall-vs-load correlation yet. RAM does not grow (working set falls from 13 MB to 5-8 MB). Real device xruns are untested (no device in this run).

## R2 64-frame misses repeated 3x (cp2): reproduced, intermittent, not engine cost

`npm run soak:rt` x3 (60 s per size). 64 frames: run 1 = 1 miss / 0 overruns / CPU peak 35.75 %; run 2 = 0 / 0 / 42.25 %; run 3 = 3 misses / 1 overrun / CPU peak 353.37 %. 256, 512, 1024 frames: 0 misses and 0 overruns in all three runs. CPU avg 1.9 % at 64 frames every time. Working set flat (13.0 -> 13.3 MB).

Explanation (partly proven): a miss occurs only when a single block takes several times its period (peak 353 %), while the average stays at 1.9 % — one block delayed, not sustained load. The 64-frame period is 1.33 ms, so any preemption of the test thread (another process, interrupt, frequency/core change) exceeds it; the longer periods absorb the same stalls. Not proven which OS event causes it (no ETW trace); the stalls scale with the 1 h runs above. Verdict: intermittent at 64 frames on a busy shared PC; absent at >= 256. A real-device 64-frame claim stays **untested**.

## R6 32 / 64-track projects (QB-music-pro-readiness-3 cp1)

`npm run soak:rt:tracks -- <s> <tracks> <buffer>` (mm-rt-test `tracksbuf`, 60 s, 48 kHz, null clock paced by the high-resolution timer, no physical device, shared busy PC). Half the tracks play a sine clip, half an **instrument stand-in** (8 saw voices + one-pole low pass in the test file; NOT the shipped PolySynth, which needs JUCE and cannot link into this plain C++ test, so shipped-synth cost per voice is **untested** here). Every track has real Eq + Compressor inserts, 8 also a real Reverb. Three 20 s phases: steady; dynamic (an insert add/remove every 100 ms, a graph swap to 4 tracks fewer/more every 2 s); seek storm (loop 0-5 s, locate every 100 ms). Misses = blocks finishing after their device deadline.

| Tracks | Buffer | Misses steady / dynamic / seek | Callback overruns | CPU avg / peak | Working set start / max / end | Edits: insert / graph swap / seek |
|---|---|---|---|---|---|---|
| 32 | 256 | 0 / 0 / 0 (run 1); 0 / 0 / 1 (run 2) | 0; 1 | 15.73 % / 69.63 %; 15.50 % / 104.87 % | 32.5 / 33.2 / 33.2 MB | 174 / 9 / 187; 185 / 10 / 200 |
| 32 | 128 | 0 / 1 / 0 | 1 | 15.38 % / 112.54 % | 32.5 / 33.2 / 33.2 MB | 189 / 10 / 200 |
| 64 | 128 | 0 / 0 / 0 | 0 | 28.11 % / 87.20 % | 32.6 / 33.5 / 33.4 MB | 194 / 10 / 200 |
| 64 | 256 | 1 / 1 / 2 | 3 | 27.61 % / 141.61 % | 32.6 / 33.5 / 33.5 MB | 194 / 10 / 200 |
| 64 | 512 | 0 / 0 / 0 | 0 | 27.25 % / 79.44 % | 32.6 / 33.7 / 33.6 MB | 194 / 10 / 200 |

Reading: average CPU scales with track count (15.5 % at 32, 27-28 % at 64, single core, stand-in instruments) and is independent of buffer size; memory is flat (no growth over three phases). The few misses (0-4 per 60 s run, all with a one-block peak of 80-140 %) are not tied to a phase or buffer size (64 tracks at 256 shows 4, at 128 and 512 shows 0), the same intermittent single-block stalls found in cp2 of task 2 on this shared PC; they are **not** proven to be engine cost. Refused edits (5-13 per run) are all `setInsert` on a track the graph swap had just removed ("unknown track"), the expected refusal; no `setGraph`/`locate` was ever refused. No late commands. Hardware: development PC (shared, other processes running), no real audio device.

## R6/R8 32-track repeat export and device disconnect/reconnect (cp2)

`npm run qb:pro3` (`planning/app/checks/qb-pro-readiness-3.test.ts`, 2 tests, 2/2 pass).

| Check | Setup | Result |
|---|---|---|
| Repeat export x2 | 32 audio tracks (staggered starts, per-track gain/pan, fades), 10 s, 48 kHz, 24-bit, offline job | both files 2 880 044 bytes, sha256 `b4780d20...e88bac0` identical; 1699 ms and 1685 ms (about 5.9x real time, includes graph load; each track plays the same source; the graph description carries no inserts, so effects are not in this export) |
| Disconnect / reconnect | 32 tracks playing on the real output "Odyssey G95SC (NVIDIA High Definition Audio)", WASAPI shared, 48 kHz / 256 frames, `debugUnplug` test hook | **simulated** (the service's hook, not a cable pull or driver removal): 1 `deviceState: disconnected` event, service answered ping while disconnected, replug reopened the device (`audioOpen: true`) without a service restart; 6.1 s test. Whether playback continues audibly after reopen and real-driver unplug behaviour are **untested** |

## Not done in this task (untested)

- cp3 idle re-run of the 1 h soak at 64 / 128: not run. The PC was in use throughout, an idle PC cannot be arranged from inside the session, and a two-hour run would hold the lane; the 46 / 466 misses therefore remain unexplained beyond the single-block-stall evidence above. `npm run soak:rt:1h64` / `soak:rt:1h128` are ready for an idle slot.
- Shipped PolySynth / sampler cost at 32-64 instrument tracks (only the stand-in was measured), insert-carrying export, physical unplug.
