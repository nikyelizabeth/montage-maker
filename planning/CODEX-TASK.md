## STATE (updated 2026-11-09 by Claude)
Last commit: see git log (QB-music-benchmark-1 commit)
Done: music benchmark 1 (results md/json, HEALTH row, BENCHMARK GAPS), report planning/reports/QB-music-benchmark-1.md
Next action: none; stress/readiness remainder is queued as 3462b-QB-music-pro-readiness-measurements.md
Failing: none (540 s busy capture hits the test-sink cap, documented)
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: QB-music-benchmark-1
Release: 1.6.9

## Goal
First Music Studio real-world benchmark per docs/benchmarks/REAL-WORLD.md (from 3412r) and planning/roadmap/ADDENDUM-QUALITY-BENCHMARKS-2026-11-06.txt, after 3460 (complete music journey).
1. Build the music fixtures (licence-free, hashed) if 3412r did not.
2. Run the song workflow in Mirage with automation (existing app-check harness): record/import multitrack, MIDI edit with built-in instruments, mix with plugins, master, export. Measure completion, steps, time, export loudness/true-peak accuracy, null/diff tests of bounce vs realtime, playback/scrub responsiveness, xruns in a 10-minute soak, CPU/RAM, workarounds.
3. Reference: if Reaper is installed, run the same steps through ReaScript where possible; otherwise mark the reference "partial" and compare against documented behaviour. Never install software or create accounts; list needs in CODEX-REPORT.md.
4. Write docs/benchmarks/real-world/music-1.6.9.md + .json; add one row to docs/HEALTH.md; list gaps as candidate tasks for 1.6.10-1.6.12 (append to planning/queue/3600-PLAN-1.6.12.md under "BENCHMARK GAPS").
Acceptance: results files exist with real measured numbers (quoted in CODEX-REPORT.md); full suites still pass. Not a release blocker unless it finds a data-loss/recording-loss bug (then fix or log per the release rules).
## Rules
Preserve every function; reuse the app-check and soak tooling; one commit; never touch master/tags/main checkout.


RH-4 acceptance preservation: read applicable DAW-v2, AUDIO-MIXER, MUSIC-EXTRAS, PLATFORM-QUALITY, RELEASE-HYGIENE, MAINTAINABILITY, UX-SYSTEM, CREATOR-JOURNEYS and HELP-AND-CODECS addenda in planning/roadmap. These add acceptance, never replace original scope: real protected save/reopen, unchanged video-only engine behavior, native RT isolation, restore drills, truthful journey evidence, proportional checks and current help for exposed features. Scope stays the current release map; later features remain behind gates.

Owner 2026-11-07 03:38 PT: also run the first stress/readiness measurements from planning/roadmap/PRO-READINESS-CHECKLIST.md (R1, R2, R6, R8 1-hour) using hw.ps1 soak-rt / test-native and the harness: 1-hour real-hardware soak at 48 kHz / 128 and / 64 samples; multitrack 32 and 64 tracks with built-in instruments+effects; dynamic graph changes during playback (add/remove tracks/effects); repeated seek/loop; device disconnect/reconnect (simulated if no hardware control; label it); repeat export twice and compare hashes. EVERY result states sample rate, buffer size, track/plugin/voice counts, CPU %, memory and the hardware. Write the table to docs/benchmarks/pro-readiness-1.6.9.md and update the checklist status column. Split into 3462b yourself if it runs long (CURRENT-RULES "Finishing a task").
