## STATE (updated 2026-11-09 by Claude)
Last commit: see git log (cp1+cp2 commit, Claude)
Done: cp1 (10 min 2-input capture via streaming writer, 8/8, 0 lost/dropped), cp2 (legacy pacer artefact: 5918/998 misses legacy vs 0/0 high-res timer; 2 misses at 64 frames new pacer unexplained). Results in docs/benchmarks/pro-readiness-1.6.9.md.
Next action: cp3 (1 h soak 128/64: needs a device-free long-duration script; add npm scripts, hw.ps1 soak-rt is fixed at 60 s and must not be edited), then cp4, cp5, cp6. Long runs: start in background, the runner notifies on completion (foreground waits/Monitor are denied).
Failing: none.
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: QB-music-pro-readiness-1
Release: 1.6.9
Lane: A
Size: large
Depends: QB-music-benchmark-1
Owns: planning/app/checks (new qb-* checks), docs/benchmarks/pro-readiness-1.6.9.md, planning/roadmap/PRO-READINESS-CHECKLIST.md status column, native/audio-service soak tooling (test paths only), planning/reports
Must-not-touch: shipped recording/playback code paths unless a data-loss bug is proven (then fix or log per release rules), stable 1.2.0 data

# Goal
Remainder of the owner 2026-11-07 03:38 PT stress/readiness request that QB-music-benchmark-1 did not cover (see docs/benchmarks/real-world/music-1.6.9.md "Not covered"). EVERY result states sample rate, buffer size, track/plugin/voice counts, CPU %, memory, hardware. Write docs/benchmarks/pro-readiness-1.6.9.md and update the checklist status column (R1, R2, R6, R8).

## Checkpoints (commit after each)
1. Soak path through the shipped disk writer (the test sink caps 2 inputs at 174.76 s, Main.cpp:1307). Done when a 10-minute 2-input capture via the real writer shows 0 lost/dropped frames and the clip length equals captured frames.
2. Decide the 256/512-frame deadline-miss reports of `npm run soak:rt` (about 5900 and 1000 per 60 s, 0 at 64/1024, reproduced twice): pacing artefact or real. Done when the soak is fixed or the cause is documented with a measurement (e.g. timer resolution on/off).
3. 1-hour real-hardware soak at 48 kHz / 128 and / 64 samples (run in the foreground in chunks under the 600 s Bash cap, or per planning/hw.ps1 soak-rt with a longer duration argument added to the script allow-list). Done when each table row has xruns, CPU %, RAM.
4. 32 and 64 track projects with built-in instruments + effects: playback CPU/xruns; dynamic add/remove of tracks/effects during playback; repeated seek/loop. Done when numbers for each are in the table.
5. Device disconnect/reconnect (simulated if no hardware control, label it) and repeat export x2 hash compare on the 32-track project.
6. Full `npm test`, typecheck, build once before the last commit; report with quoted counts.

## Manager decisions
- Never install software; REAPER reference stays partial unless the owner installs it.
- Results stay internal; missing = unknown, never zero.
