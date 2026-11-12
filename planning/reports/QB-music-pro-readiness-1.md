# QB-music-pro-readiness-1 report
Agent: Claude
Result: partial

Commit: 64ec9c0e. Results: docs/benchmarks/pro-readiness-1.6.9.md.

- cp1 done: 10-min two-input capture through the streaming writer, 8/8: 601.86 s captured in 601.66 s wall, 0 lost, 0 dropped, 0 xruns, clips 28 889 600 frames each. A first run on a stale build stopped at the 174.79 s cap (5/8); fixed by `npm run build` after adding the test-only `MM_TEST_STREAM_RECORDING` pass-through in src/main/audioIpc.ts.
- cp2 done: legacy pacer 5918 (256) / 998 (512) misses reproduced; high-res timer pacer 0 / 0; callback overruns 0 and CPU ~1.5-1.9 % in both. Artefact of the soak's `sleep_for(1 ms)`. Open: 2 misses at 64 frames with the new pacer.
- Checks: `npm run typecheck` clean. Full `npm test` not run (cp6 pending in the follow-up).
- Not done: cp3-cp6, moved to planning/queue/3462c-QB-music-pro-readiness-2.md.
- Codex decision: kept hw.ps1 untouched; added `soak:rt:legacy` npm script.
