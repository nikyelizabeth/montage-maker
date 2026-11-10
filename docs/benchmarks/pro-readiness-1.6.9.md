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

## R2 after the real-time thread / memory fix (NATIVE-rt-thread-priority-and-stall-fix)

Change (`native/audio-service/src/RtThread.h`, used by the service callback and the soak pacer): MMCSS "Pro Audio" at `AVRT_PRIORITY_HIGH` (fallback `THREAD_PRIORITY_TIME_CRITICAL`), `timeBeginPeriod(1)` for the lifetime, 128 MB hard working-set floor, engine buffers (10.4 MB) prefaulted + `VirtualLock`ed, plus a worst-8 stall recorder (score = (busy + late start) / budget, phase). Render path audit: no allocation/lock/I/O found in `Engine::render` or the service callback (allocation guard in `rt_test` still 0, recorder included). Same PC (i9-10900K), no audio device, lane B agent work running in parallel (not idle; not controlled).

| Run | Before (task 2 / 3462c) | After |
|---|---|---|
| 1 h @128: misses / overruns / CPU peak / working set end | 46 / 6 / 202.44 % / 7.8 MB | **0 / 0 / 34.74 %** / 15.1 MB (flat 14.9-15.3) |
| 1 h @64: misses / overruns / CPU peak / working set end | 466 / 44 / 2033.72 % / 4.6 MB | **202 / 0 / 51.87 %** / 15.3 MB (flat 15.0-15.3), quiet PC, spin 333 us |
| `soak:rt` 60 s @64 / 256 / 512 / 1024: misses (overruns 0 in every run) | 1-3 / 0 / 0 / 0 (x3) | 5 / 0 / 0 / 0, 2 / 0 / 0 / 0, 16 / 0 / 0 / 0 (quiet PC) |
| `soak:rt:tracks` 60 s, 64 tracks @256: misses steady/dynamic/seek, overruns, CPU avg/peak | 1 / 1 / 2, 3, 27.61 % / 141.61 % | **0 / 0 / 0, 0**, 27.36 % / 70.97 % (WS 34.7-35.2 MB) |
| `soak:rt:tracks` 60 s, 32 tracks @128 | 0 / 1 / 0, 1, 15.38 % / 112.54 % | **0 / 0 / 0, 0**, 16.18 % / 65.35 % (WS 34.6-35.0 MB) |

1 h @128 worst blocks (all below the deadline): 8 of 8 are phase **schedule** (late start 0.95-2.36 ms, busy 53-108 us), i.e. the pacer thread woke late; engine work never exceeded 108 us of the 2667 us budget. Pass bar at 128 frames (0 overruns/h, <= 2 misses/h): **met** on this run.

### 64 frames: first 1 h run got worse, cause attributed by the stall recorder, pacer fixed, A/B

The first 1 h @64 run after the fix (pacer unchanged: timer wait, then **spin the last 2 ms**) gave 4158 misses / 294 overruns / CPU peak 236.74 % (working set flat 15.0-15.3 MB). Its worst blocks were all phase *schedule* (late start up to 15.7 ms, busy <= 66 us) or *render* with ~3 ms wall time for ~60 us of work (thread preempted mid-block). At a 1.33 ms period a 2 ms spin margin means the pacer **never blocks**; a thread raised to MMCSS that spins ~100 % is the pattern Windows MMCSS throttles/preempts (SystemResponsiveness share), and a real WASAPI device thread never does it (it blocks on the device event every period). The soak pacer now spins only min(2 ms, period/4) (333 us at 64, 667 us at 128, 1333 us at 256, 2 ms at 512+; the 1 h @128 row above ran with the old 2 ms margin) and otherwise blocks on the high-resolution timer; `spin<us>` / `noprio` reproduce the old configurations.

A/B, 240 s each @64, run back to back (lane B agent busy throughout, same conditions):

| Thread setup | Pacer spin | Misses | Overruns | CPU peak | Worst stall |
|---|---|---|---|---|---|
| none (baseline) | 2 ms (old) | 878 | 50 | 3034.74 % | 40.5 ms render (preempted) / 39.1 ms late start |
| MMCSS + memory | 2 ms (old) | 897 | 68 | 192.79 % | 6.3 ms late start |
| none (baseline) | 333 us (blocks) | 53 297 | 1093 | 3645.25 % | 79.2 ms late start |
| **MMCSS + memory** | **333 us (blocks)** | **68** | **0** | **36.92 %** | 2.3 ms late start |

Reading: a blocking audio thread needs the MMCSS priority (without it, wake-ups come 50-80 ms late under load); with MMCSS it must block, not spin. The remaining 68 misses are all phase *schedule* with late starts of 1.3-2.3 ms (high-resolution timer wake jitter vs a 1.33 ms period); engine work in those blocks was 39-74 us. The test pacer stands in for the device; the service's real callback is event-driven (JUCE WASAPI), so it matches the "blocks + MMCSS" row in structure, but a real-device 64-frame run is **untested**.

### 64 frames, 1 h on a quiet PC (2026-11-09 17:40-18:40 PT)

Run with planning/QUIET set and lane B idle (planning/LANE-B-IDLE present before the start, so no overlap with lane B builds/tests); pacer: MMCSS Pro Audio (high), 1 ms timer, high-resolution waitable timer (`CREATE_WAITABLE_TIMER_HIGH_RESOLUTION`), spin margin 333 us, 10.4 MB locked, 0 lock failures. Result: **202 misses / 0 overruns / CPU avg 1.96 %, peak 51.87 %**, working set 15.0 / 15.3 / 15.3 MB; misses accumulate evenly (49 / 69 / 89 / 128 / 171 / 202 at each 10 min mark), no bursts. All 8 worst blocks are phase **schedule** (late start 2.4-4.2 ms, worst 4193 us at t=447.6 s), engine busy 34-87 us of the 1333 us budget. In the three `soak:rt` 64-frame minutes most worst blocks start 1.13-1.19 ms late, i.e. the timer wake lands about one 1 ms tick late.

Verdict against the pass bar: 128 frames **met** (0 overruns, 0 misses in 1 h). 64 frames **not met** (202/h vs target <= 10/h, but 0 overruns, down from 466 / 44 before and from 4158 / 294 in the contaminated run). Attributed cause of every remaining miss: the soak pacer's wake-up latency (timer + scheduler), never engine work; the engine's worst block at 64 frames used 87 us (6.5 % of the budget). What is left: (1) a real-device 64-frame run (the service's callback is woken by the WASAPI device event, not this timer), (2) if the pacer must stand in for 64-frame devices, an event-driven or longer-spin pacer variant measured on a quiet PC. Neither changes the engine; the bar is not loosened.

## 64 frames: real device and pacer variants (NATIVE-rt-64frame-real-device-and-pacer, 2026-11-09)

All runs below on a quiet PC: planning/QUIET created, lane B idle (planning/LANE-B-IDLE present) before the first run, runs back to back, nothing else from either lane running. 48 kHz, 16 tracks sine + loop, MMCSS Pro Audio (high), 1 ms timer, 10.4 MB locked, 0 lock failures.

### Real device (cp1): `npm run soak:rt:device:list` / `soak:rt:device:144` (test/native/audioRtDeviceSoak.test.ts)

The real service (`mm-audio-service --test-hooks`), not the rt_test pacer: open the default output, play a 16-track sine loop at about -60 dBFS, poll `getEngineState` every 5 s.

| Device | Mode | Frames | Duration | Device xruns | Callback overruns | CPU peak |
|---|---|---|---|---|---|---|
| Odyssey G95SC (NVIDIA High Definition Audio) | — | **64** | — | **untested: device offers only** WASAPI exclusive 144/160/192/224/256/288/320/352/384/416/448/480/512/576/640/704, WASAPI shared 480 (48 kHz only) | | |
| same | WASAPI exclusive | 144 (3.0 ms, out latency 6 ms) | 600 s | **0** | **0** | 5.07 % |

The 144-frame run is the smallest buffer this machine's only output offers; it shows the service's real event-driven callback (MMCSS) holds a 3 ms period for 10 min with 200 533 blocks delivered. Caveat: the device xrun figure is JUCE's `getXRunCount()` for WASAPI, which may not see every output underrun; the callback overrun counter is the engine's own. A 64-frame device (USB/ASIO interface) is still needed for a real 64-frame result.

### Pacer variants @64, 240 s each (cp2): `npm run soak:rt:buf -- 240 64 <options>`

| Pacer | Spin margin | Misses | Overruns | CPU peak | Worst stall |
|---|---|---|---|---|---|
| timer (was the default) | 333 us | 14 | 0 | 39.05 % | 1554 us late start (schedule) |
| timer | 667 us | 1 | 0 | 37.17 % | 1987 us late start |
| **timer** | **1000 us** | **0** | **0** | 38.32 % | 1009 us late start (below the 1333 us budget) |
| event (`pacer=event`: MMCSS ticker thread signals an auto-reset event per period, audio thread blocks on it) | 333 us (ticker) | 4 (4 periods skipped) | 0 | 32.59 % | 1496 us late start |
| event | 1000 us (ticker) | 1 (at t = 0.0 s, ticker start-up) | 0 | 41.32 % | 1441 us at t = 0 |

Every worst block in every variant is phase *schedule*; engine busy <= 73 us. Reading: the timer wake lands roughly one 1 ms tick late; a spin margin of 3/4 of the period absorbs it while the thread still blocks on the timer every period. The event pacer adds a second thread hop and does not beat a plain timer with the same margin; it stays available as `pacer=event`.

### Default changed (cp3)

`spinMargin` now spins 3/4 of the period when the period is under 2 ms (1000 us at 64 frames); 128 frames and up keep min(2 ms, period/4) (666 us at 128, 1333 at 256, 2000 at 512/1024), so their pacing is unchanged. After the change: `soak:rt` 64/256/512/1024 = **0/0/0/0 misses, 0 overruns**; `soakbuf 240 128` = **0 misses, 0 overruns**; `test:rt` ALL PASSED.

1 h @64 with the new default (quiet PC, 2026-11-09 ~18:35-19:35 PT): **77 misses / 0 overruns**, CPU avg 2.00 %, peak 48.97 %, working set 15.0 / 15.3 / 15.3 MB. Misses at each 10 min mark: 2 / 8 / 33 / 44 / 60 / 77 (uneven: 25 between 20 and 30 min). All 8 worst blocks are phase *schedule* with late starts of **4.1-4.7 ms** (engine busy 30-59 us), and they come in pairs a few blocks apart (t = 1578.3/1578.4 s, 1667.5/1667.5 s): a 3-4 ms period during which the MMCSS thread did not run at all. A spin margin cannot absorb that (the thread is not running, not waking late).

Verdict: 64 frames **still not met** (77/h vs <= 10/h; was 202/h with 333 us, 466/h before the parent fix); 0 overruns; the engine is never the cause. The 240 s sweep (0 misses for spin1000) did not predict the hour: the residue is rare multi-millisecond preemptions of the whole thread (DPC/ISR or a higher-priority thread), not timer wake jitter. Whether a real 64-frame device thread sees the same gaps is untested (no 64-frame device here). Follow-up: planning/queue/3462fc-NATIVE-rt-64frame-preemption-gaps.md.

## 64 frames: where the multi-millisecond gaps come from (NATIVE-rt-64frame-preemption-gaps, 2026-11-09)

Quiet PC (planning/QUIET + planning/LANE-B-IDLE present, runs back to back), 48 kHz, 16 tracks sine + loop, MMCSS Pro Audio (high), 1 ms timer, 10.4 MB locked, spin margin 1000 us (the default).

### Gap recorder (cp1): `npm run soak:rt:buf -- <s> 64 gaps`

Test-only, allocation-free (fixed 64-slot table, counters for all). For every block whose render starts > 2 ms after its due time it records the wall time, the CPU at the start of the wait and at render (`GetCurrentProcessorNumber`), how late the last high-resolution timer wait returned, and the longest step between two consecutive spin samples with the thread's own cycle count across it (`QueryThreadCycleTime`; interrupt/DPC time is not charged to the thread). Classes: **wake-late** (the timer returned > 1 ms late: the thread was blocked and was not dispatched after its timer expired), **spin-preempted** (a spin step > 1 ms with the thread running < 20 % of it), **spin-running**, **catch-up** (no wait at all: the block was already due because the previous block started late; not a new gap). Output: `SOAKGAP` summary + one row per gap.

Result: in all three 600 s runs below **every gap is wake-late** (timer wake 3.1-9.3 ms late, the thread ran ~1 us across its longest spin step); **spin-preempted 0, spin-running 0**. So the thread is never preempted while it runs; it is woken 3-9 ms after its timer expires. With unpinned threads the wake lands on a different CPU in 4 of 4 wake-late gaps (e.g. 0 -> 17, 10 -> 1).

### Affinity A/B @64, 600 s each (cp2): `npm run soak:rt:buf -- 600 64 gaps [affinity=last|affinity=not0]`

| Pacer thread affinity | Misses | Overruns | Blocks > 2 ms late (wake-late / catch-up) | Worst stall | CPU peak |
|---|---|---|---|---|---|
| default (no pinning) | **1** | 0 | 1 (1 / 0) | 2489 us late start (timer wake 3480 us late, CPU 0 -> 17) | 44.17 % |
| `affinity=last` (CPU 19 only) | **59** | 0 | 41 (24 / 17), bursts at t = 239-242 s and 300-302 s | 8351 us late start (timer wake 9347 us late) | 14.08 % |
| `affinity=not0` (every CPU but 0) | **6** | 0 | 4 (3 / 1) | 4049 us late start (timer wake 5044 us late) | 53.26 % |

Engine busy <= 101 us in every recorded stall (phase *schedule*). Note the default's 1 miss in 600 s against 77 in the 1 h run above: 10-minute runs vary a lot; one quiet 10 minutes says little about the hour.

### Verdict (cp3)

No variant is clearly better (bar: <= 1/3 of the default's misses); pinning makes it worse (a pinned thread cannot be woken on another CPU when its own is busy). Soak default unchanged (no affinity). **Cause outside the process (DPC/ISR or timer-interrupt delivery: the thread is blocked and is dispatched 3-9 ms after its timer expires); bar (<= 10 misses/h at 64 frames) not reachable with a timer stand-in on this PC.** Attributing the DPC/ISR source needs a kernel trace (inbox `wpr`/ETW), not more soaks. 128 frames already meets the bar (0/0 in 1 h).

### Real 64-frame device (cp4)

**Untested: device offers only** WASAPI exclusive 144..704 / shared 480 (Odyssey G95SC, NVIDIA HDMI; device list of 2026-11-09). Moved to 1.6.10 with ASIO real-device testing (task 3513), follow-up planning/queue/3513a-NATIVE-rt-64frame-asio-device-and-dpc-trace.md.

### Scarlett Solo WASAPI format probe (HW-SCARLETT-1, 2026-11-10)

Read-only. Control rate left at 44.1 kHz (not changed). Driver Focusrite Usb 4.65.5.658 / Control 3.6.0.1822 / PID_8211. Artifacts: `planning/reports/HW-SCARLETT-1-wasapi-format-probe.json`, `planning/reports/HW-SCARLETT-1-engine-buffers-probe.json`.

| Device | Backend | Mix / exclusive formats | Periods | Engine buffers (frames) | 64-frame |
|---|---|---|---|---|---|
| Scarlett Solo USB (Speakers + Analogue 1+2) | WASAPI shared | mix **44.1 kHz float32 stereo**; shared IsFormatSupported native only at 44.1; other rates → closest=mix | def 10 ms / min 3 ms (441 / 132 fr @ 44.1) | **441** only | no |
| same | WASAPI exclusive | **44.1 kHz 16-bit PCM only** at current Control clock; 24/32 and 48–192 **unsupported** until approved Control rate change | same GetDevicePeriod | **132…2048** (stepped list; min 132) | **no 64** |

## Seek / loop soak (QB-seek-loop-soak-gap, 2026-11-09)

New mode `npm run soak:rt:seekloop -- <s> <frames>` (rt_test.cpp `seekLoopSoak`; test code only, no engine change). Quiet PC (planning/QUIET + LANE-B-IDLE present before the first run, nothing else running), 48 kHz, 16 tracks sine, MMCSS Pro Audio (high), 1 ms timer, spin margin as default.

- **Loop boundary accuracy** (unpaced, `<s>` seconds of audio, loop of 239 877 samples so no block size aligns with the boundary): clicks on the first, the 778th and the last sample of the loop region must appear at exactly the expected output sample every pass.
- **Paced soak**: first half plain 5 s loop, second half loop plus a `locate` to a pseudo-random position every 20 ms from a control thread.

| Buffer | Duration | Boundary check (clicks expected / wrong samples) | Misses: loop half / seek half | Seeks (refused) | Callback overruns | CPU avg / peak | Late commands |
|---|---|---|---|---|---|---|---|
| 128 | 600 s | 362 / **0** | **0 / 0** | 14 449 (0) | 0 | 1.99 % / 21.40 % | 0 |
| 64 | 600 s | 362 / **0** | **0 / 0** | 14 539 (0) | 0 | 2.02 % / 42.97 % | 0 |

Stall recorder: the three worst stalls at 128 were phase *schedule* (late start 1.1-1.6 ms, engine busy <= 53 us, budget 2667 us); at 64 phase *schedule* (late start 1.08-1.19 ms of a 1333 us budget, busy <= 54 us). None crossed the deadline. Seeking does not add engine cost: busy stayed under 55 us in the worst stalls. Limit: one 10-minute run per size on one PC; the 64-frame hour-scale gaps seen earlier (DPC/ISR, outside the process) can still occur and were not reproduced here. Not tested: seek/loop on a real device, with inserts or plugin-heavy sessions.

## Not done in this task (untested)

- Real-device 64-frame soak (WASAPI exclusive / ASIO at 64 frames): untested; this machine's only output (NVIDIA HDMI, Odyssey G95SC) offers 144 frames minimum in exclusive mode and 480 in shared mode. Real-device 144 frames: 0/0 in 10 min (above).
- `locked total` in `soak:rt` grows by 10.4 MB per buffer size (each block size creates a new engine; the counter sums the bytes passed to `VirtualLock` and does not subtract regions of a destroyed engine). The service creates one engine, so this does not apply there; the counter is not an actual leak measurement.
- Shipped PolySynth / sampler cost at 32-64 instrument tracks (only the stand-in was measured), insert-carrying export, physical unplug.
