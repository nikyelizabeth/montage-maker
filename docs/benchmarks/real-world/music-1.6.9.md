# Music Studio real-world benchmark 1 (1.6.9, QB-music-benchmark-1)

Run 2026-11-09 by Claude (automated harness). Protocol: [../REAL-WORLD.md](../REAL-WORLD.md). Raw data: [music-1.6.9.json](music-1.6.9.json). Harness: `planning/app/checks/qb-music-1.mjs` (new), `daw-d18-busy-capture.mjs`, `npm run soak:rt`; run with `planning/hw.ps1 check ...`.

**Honest scope.** This measures Mirage only, on this PC (Windows 11 Home 10.0.26300, i9-10900K, 48 kHz, test clocks, no physical interface). Reference app: REAPER is not installed (checked 2026-11-06), nothing was installed, so the reference is **partial/none** and no win/loss is claimed. No human voice or instrument fixture exists, so no quality comparison is made. This is not a score.

## Tasks (M1-M6)

| Task | Status | Evidence (real numbers) |
|---|---|---|
| M1 record 2 inputs | done (2 of the 8 inputs in the protocol) | 96000 frames per input, 0 lost, 0 dropped; 2 clips of 96000 placed |
| M2 MIDI with built-in instrument | done | 4 notes (60 64 67 72) recorded from the on-screen keyboard |
| M3 sample/drum edit | not run | untested |
| M4 mix | partial | typed -6 dB and pan L40 stored; EQ/compressor/routing/plugins not driven (0 plugins) |
| M5 master + export | partial | Mix as WAV 24-bit x2 and WAV stems x3 done; no master processing or loudness target |
| M6 save/reopen | done | music-section hash `b36d288a3b0b103f` before and after relaunch; reopen 8.68 s |

Step timings are cumulative from launch in the harness (tool latency included, not human time): new project 12.3 s, MIDI take 16.8 s, audio take 19.5 s, mix edit 22.8 s, two exports + loudness 37.4 s, save + reopen 51.0 s. Actions are scripted DOM clicks, so action counts are not human step counts.

## Measurements

| Metric | Result |
|---|---|
| Repeat export (R6) | two Mix-as-WAV runs byte-identical, SHA-256 `b35d1d67...a713f` |
| Export time | 3.75 s and 3.51 s for the 8 s mix; stems (3) 5.97 s |
| Mix loudness (ffmpeg 6.1.1 ebur128) | integrated -6.3 LUFS, LRA 7.9 LU, true peak -0.9 dBTP. Loud test signal; no second meter, so accuracy is not established |
| Stems-sum minus mix null | RMS -154.6 dBFS, peak -138.5 dBFS (below the 24-bit rounding floor) |
| Bounce vs real-time null | not measured (no harness path records live playback output) |
| Busy-UI capture, 2 inputs, 150 s | 151.05 s captured in 150.86 s wall, 0 lost, 0 dropped, 0 xruns; page switch median 7 ms, p95 11 ms, max 13 ms under 2 x 150 ms main-thread blocks per second |
| RAM (working set, electron.exe x5 + mm-audio-service) | 475 MiB idle, 563 MiB before export, 559 MiB after |
| Native RT soak 60 s, 16 tracks, per buffer size | 64: 0 and 2 misses; 256: 5973 and 5917; 512: 1008 and 1003; 1024: 0 and 0; callback overruns 0; CPU avg 1.7-1.8 %, peak 3.3-18.4 % (two runs) |

## Findings

1. **Harness limit, not a loss bug:** a 540 s two-input busy-UI capture failed after 174.87 s (10752 frames dropped, no clips placed). Cause: the test sink (`native/audio-service/src/Main.cpp:1307`, 2^24 floats shared by all tracks) is full at 8388608 frames per input. The 150 s run passes, so the shipped recording path is not shown faulty, but the 10-minute capture through the real disk writer is **untested**.
2. **Needs follow-up:** the headless native soak reports many deadline misses at 256 and 512 frames (about 53 % and 9 % of cycles) but none at 64 and 1024. Reproduced in two runs. It may be a pacing/timer artefact of the unpaced headless clock, which would make the soak's xrun count not comparable across buffer sizes; not proven either way.
3. Run-to-run export hashes differ between separate launches (`276e0872...` vs `b35d1d67...`; cause not investigated, probably the test signal or ids); only same-launch repeat equality is established.

## Not covered (untested)

10-minute and 1-hour soak at 128/64 samples on a device; 32/64 tracks with instruments and effects; dynamic graph changes during playback; repeat seek/loop; device disconnect; plugin mix/master; M3; playback/scrub latency; REAPER reference; physical interfaces and other machines. The PRO-READINESS first measurements for these are split to `3462b` (queued).

## Gaps (candidate tasks for 1.6.10-1.6.12)

Listed in `planning/queue/3600-PLAN-1.6.12.md` under BENCHMARK GAPS.
