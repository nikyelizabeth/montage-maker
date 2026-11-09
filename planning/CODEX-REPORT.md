# CODEX-REPORT: QB-music-benchmark-1

Agent: Claude
Result: partial. Full text: planning/reports/QB-music-benchmark-1.md

- J1 journey re-run unchanged: d18 44/44.
- New check planning/app/checks/qb-music-1.mjs 12/12: repeat export byte-identical (SHA-256 b35d1d67...a713f, 3.754 s / 3.511 s), mix -6.3 LUFS / -0.9 dBTP, stems-sum null RMS -154.63 dBFS, reopen 8.68 s with equal music hash, RAM 475-563 MiB.
- Busy-UI 2-input capture 150 s: 8/8, 0 lost/dropped/xruns, page switch p95 11 ms. 540 s run failed (5/8) at the test-sink cap (Main.cpp:1307, 174.76 s), not a shipped-writer loss.
- soak:rt: 256/512-frame deadline misses (~5900 / ~1000 per 60 s) reproduced twice; cause open.
- Results: docs/benchmarks/real-world/music-1.6.9.md + .json; HEALTH row; BENCHMARK GAPS in 3600-PLAN-1.6.12.md.
- Needs for owner: REAPER installation if a reference run is wanted (nothing installed).
- Not done: 1-hour soaks, 32/64 tracks, pro-readiness table; queued as planning/queue/3462b-QB-music-pro-readiness-measurements.md.
- No product source changed; typecheck/npm test not re-run (last full run in 23e50478).
