# Task

Status: queued
Model: sonnet
Id: QB-music-pro-readiness-3
Release: 1.6.9
Lane: A
Size: large
Depends: QB-music-pro-readiness-2
Owns: planning/app/checks (new qb-* checks), package.json (new soak/bench scripts only), native/audio-service/test (test paths only), docs/benchmarks/pro-readiness-1.6.9.md, planning/roadmap/PRO-READINESS-CHECKLIST.md status column, planning/reports
Must-not-touch: shipped recording/playback code paths unless a data-loss bug is proven, planning/hw.ps1, stable 1.2.0 data

# Goal
Finish QB-music-pro-readiness-2 (cp1 + cp2 done; results in docs/benchmarks/pro-readiness-1.6.9.md). Every result states sample rate, buffer, track/plugin/voice counts, CPU %, memory, hardware. Missing = unknown, never zero.

## Checkpoints (commit after each)
1. 32 and 64 track projects with built-in instruments + effects: playback CPU/xruns; dynamic add/remove of tracks/effects during playback; repeated seek/loop. Done when numbers are in the table.
2. Device disconnect/reconnect (debugUnplug, label simulated) and repeat export x2 hash compare on the 32-track project.
3. Optional re-run of the 1 h soak at 64/128 (`npm run soak:rt:1h64`, `soak:rt:1h128`, background, wait for the notification) with nothing else running if the runner can arrange it; goal: show whether the 46 / 466 misses vanish on an idle PC.
4. Full `npm test`, typecheck, build once before the last commit; update checklist R1, R2, R6, R8 status; report with quoted counts.

## Manager decisions
- Test-only env `MM_TEST_STREAM_RECORDING=1` starts the service with `--stream-test-recording` (harness runs the BUILT app: `npm run build` first).
- Soak pacer is a high-resolution waitable timer; `soak:rt:legacy` keeps the old pacer; `soak:rt:buf -- <s> <buffer>` runs one buffer size; `soak:rt:1h128`/`1h64` are the hour runs.
- Never install software; REAPER reference stays partial.
