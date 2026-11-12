# DAW-MC2b — Processing threads UI, QUIET measurement, Auto on, instruments inside graph nodes

Agent: claude-opus
Result: done (UI review 3516b1-UIREVIEW-DAW-MC2b.md queued next)

Journey status: Music Studio playback sounds identical (bit-identical at every thread count); Auto now mixes on several cores on machines with >= 4 logical cores. Export/bounce/freeze unchanged. No journey stage regressed.

Full report: planning/reports/DAW-MC2b.md (what/why, commits, tests with counts, harness 20/20 + 7 theme shots, QUIET bench/soak tables, decisions, deferred risks).

Key numbers (QUIET PC, lanes B/C idle): soak 64 tracks 60 s, 0 misses everywhere; cpu peak 69.0 -> 32.5 % at 64 frames (4 workers), 64.5 -> 43.1 % at 128 frames (8 workers); bench p99 801.7 -> 265.4 us (64 frames, 4 workers), 1339.9 -> 474.5 us (128 frames, 4 workers). -> `AUTO_MULTICORE_ENABLED = true`.

Tests: npm test 3942 / 3939 pass / 0 fail / 3 skipped; test:native 89 / 87 / 0 fail / 2 skipped; rt_test ALL PASSED; typecheck clean; build ok; MAP current.
