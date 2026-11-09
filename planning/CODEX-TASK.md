## STATE (updated 2026-11-09 by Claude)
Last commit: see git log (QB-music-pro-readiness-2 cp1-2)
Done: cp1 (1 h soak 128/64), cp2 (64-frame misses repeated 3x)
Next action: cp3-5 continue in queue file 3462d-QB-music-pro-readiness-3.md
Failing: none (1 h soaks show deadline misses 46 @128, 466 @64 — recorded, not a pass)
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: QB-music-pro-readiness-2
Release: 1.6.9
Lane: A
Size: large
Depends: QB-music-pro-readiness-1
Owns: planning/app/checks (new qb-* checks), package.json (new soak/bench scripts only), native/audio-service/test (test paths only), docs/benchmarks/pro-readiness-1.6.9.md, planning/roadmap/PRO-READINESS-CHECKLIST.md status column, planning/reports
Must-not-touch: shipped recording/playback code paths unless a data-loss bug is proven, planning/hw.ps1, stable 1.2.0 data

# Goal
Continue QB-music-pro-readiness-1 (cp1 and cp2 done, commit 64ec9c0e; results in docs/benchmarks/pro-readiness-1.6.9.md). Every result states sample rate, buffer, track/plugin/voice counts, CPU %, memory, hardware.

## Checkpoints (commit after each)
1. 1-hour soak at 48 kHz / 128 and / 64 samples. hw.ps1 soak-rt is fixed at 60 s and may not be edited: add package.json scripts (e.g. `soak:rt:1h128`) or a rt_test `soak <s> <buffer>` mode, run in the background (the runner notifies on completion; foreground sleeps and Monitor are denied). Done when each table row has xruns, CPU %, RAM.
2. Explain the 2 deadline misses at 64 frames seen with the high-resolution pacer (CPU peak 32.8 %): repeat 3x, record. Done when reproduced-and-explained or shown absent.
3. 32 and 64 track projects with built-in instruments + effects: playback CPU/xruns; dynamic add/remove of tracks/effects during playback; repeated seek/loop. Done when numbers are in the table.
4. Device disconnect/reconnect (debugUnplug, label simulated) and repeat export x2 hash compare on the 32-track project.
5. Full `npm test`, typecheck, build once before the last commit; update checklist R1, R2, R6, R8 status; report with quoted counts.

## Manager decisions (made in QB-music-pro-readiness-1)
- Test-only env `MM_TEST_STREAM_RECORDING=1` starts the service with `--stream-test-recording` (the harness runs the BUILT app: run `npm run build` first).
- The soak pacer is a high-resolution waitable timer; `soak:rt:legacy` keeps the old pacer.
- Never install software; REAPER reference stays partial. Missing = unknown, never zero.
