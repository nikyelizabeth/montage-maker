# QB-music-benchmark-1 report

Agent: Claude
Result: partial (first Music benchmark done and recorded; the long/stress part split to 3462b)

## Journey status first
J1 stages untouched; the d18 journey was re-run unchanged: 44/44 passed (new project 11.1 s, WAV export at 44.2 s, saved 46.9 s, FLAC reopen 61.4 s, MP3 reopen 75.3 s). No journey regressed.

## What was done
- New harness check `planning/app/checks/qb-music-1.mjs` (isolated data, real native service, null-clock interface): MIDI take with built-in instrument, 2-input audio record, typed mixer edit, Mix as WAV x2, stems, ebur128 loudness, stems-sum null, save, relaunch. Run result: 12/12 passed.
- Results: `docs/benchmarks/real-world/music-1.6.9.md` + `.json`; row added to `docs/HEALTH.md`; gaps appended to `planning/queue/3600-PLAN-1.6.12.md` under BENCHMARK GAPS.

## Measured numbers (quoted from the runs)
- Repeat export byte-identical: SHA-256 `b35d1d674806d39b719db709a4e0db2bdd2eae5a7d5245c156e4a7aba31a713f` twice; 3.754 s and 3.511 s.
- Mix: -6.3 LUFS, LRA 7.9 LU, true peak -0.9 dBTP. Stems-sum minus mix: RMS -154.63 dBFS, peak -138.47 dBFS.
- Reopen 8.68 s; music-section hash `b36d288a3b0b103f` equal before/after.
- RAM (electron.exe x5 + mm-audio-service): 475 MiB idle, 563 before export, 559 after.
- Busy-UI capture 150 s: `8/8 passed`, 151.05 s captured in 150.86 s, 0 lost, 0 dropped, 0 xruns, page switch median 7 / p95 11 / max 13 ms.
- `soak:rt` (60 s, 16 tracks) deadline misses, run 1 / run 2: 64: 0 / 2; 256: 5973 / 5917; 512: 1008 / 1003; 1024: 0 / 0; overruns 0; CPU avg 1.68-1.83 %.

## Findings
1. 540 s busy capture FAILED (5/8): 174.87 s captured, 10752 frames dropped, no clips. Cause traced to the test sink (`native/audio-service/src/Main.cpp:1307`, 2^24 floats shared = 8388608 frames per input for 2 inputs). Harness limit, not a shipped-writer loss; no data-loss bug found. Kept the 150 s run as the recorded result.
2. soak:rt misses at 256/512 frames, reproducible; cause open (possible pacing artefact). Candidate task in 3462b.
3. Export hashes differ between separate launches; same-launch equal.

## Not done / untested
Reference app (REAPER not installed; none installed), M3, plugin/EQ/compressor mixing, master loudness target, bounce-vs-real-time null, playback/scrub latency, CPU % of app processes, 10-min and 1-hour soaks, 32/64 tracks, dynamic graph changes, seek/loop, device disconnect. Follow-up: `planning/queue/3462b-QB-music-pro-readiness-measurements.md`. Needs for the owner: install REAPER if a reference run is wanted (nothing installed by me).

## Tests
No product source changed (docs, one new harness script, queue/plan text), so typecheck and `npm test` were not re-run for this task; the last full run is in commit 23e50478 (3078/3077, 0 fail, 1 skipped). Acceptance "full suites still pass" is therefore inherited, not re-verified.

## Deviations
Only 150 s of the requested 10-minute soak ran through the harness (sink limit above). The task's PRO-READINESS table (docs/benchmarks/pro-readiness-1.6.9.md) and checklist status column were not written; they move to 3462b.
