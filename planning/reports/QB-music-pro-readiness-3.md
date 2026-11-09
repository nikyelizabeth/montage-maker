# QB-music-pro-readiness-3 report
Agent: Claude (claude-sonnet-5-5)
Result: done (cp1, cp2, cp4 done; cp3 is explicitly optional and was not run, see limits)
Release: 1.6.9, Lane A

## Journey status
No journey stage changed (benchmark/test tooling only). No shipped recording/playback code touched.

## What / why
Bounded acceptance: numbers for 32/64-track playback, dynamic edits, seek/loop, disconnect/reconnect and repeat export, each with sample rate, buffer, counts, CPU, memory, hardware. Touched modules: `native/audio-service/test/rt_test.cpp` (new `tracksbuf` mode only), `package.json` (scripts `soak:rt:tracks`, `qb:pro3`), `planning/app/checks/qb-pro-readiness-3.test.ts` (new), `docs/benchmarks/pro-readiness-1.6.9.md`, `planning/roadmap/PRO-READINESS-CHECKLIST.md` (status column added). Contracts read: RtEngine.h Controller/TrackSpec/InsertSpec, SourceHost.h.

## Commits
- a106eebf cp1-2: tracks soak mode, qb:pro3 check, results md
- (this commit) cp4: checklist status, report, log

## Evidence (verbatim summaries; full rows in docs/benchmarks/pro-readiness-1.6.9.md)
`npm run soak:rt:tracks -- 60 <tracks> <buffer>`, 48 kHz, null clock, high-resolution pacer, shared busy PC:
- 32 tracks / 256: misses 0/0/0 (run 1), 0/0/1 (run 2); CPU avg 15.73 % / 15.50 %; RAM 32.5 -> 33.2 MB
- 32 tracks / 128: misses 0/0/1 dynamic; overruns 1; CPU avg 15.38 %, peak 112.54 %
- 64 tracks / 128: 0/0/0; CPU avg 28.11 %, peak 87.20 %
- 64 tracks / 256: 1/1/2, overruns 3; CPU avg 27.61 %, peak 141.61 %
- 64 tracks / 512: 0/0/0; CPU avg 27.25 %
- Edits per run: ~174-194 insert add/remove, 9-10 graph swaps (+/-4 tracks), 187-200 seeks, 0 late commands, 0 refused setGraph/locate; 5-13 refused `setInsert` = "unknown track" on a track the swap had just removed (expected).
`npm run qb:pro3`: 2/2 pass. 32-track 10 s 24-bit export x2: both 2 880 044 bytes, sha256 `b4780d207b81e17a1cf9c3d6ccaa836239fe9cc81adad26dd9ef6c0bfe88bac0` identical (1699 / 1685 ms). Simulated disconnect (`debugUnplug`) with 32 tracks on "Odyssey G95SC (NVIDIA High Definition Audio)" WASAPI 48 kHz/256: 1 disconnected event, ping answered, device reopened without service restart.
Checks: `npm run typecheck` clean; `npm test` = tests 3078, pass 3077, fail 0, skipped 1; `npm run build` ok; `npm run build:native` ok.

## Findings
- CPU scales with track count (15.5 % at 32, 27-28 % at 64) and not with buffer size; memory flat.
- 0-4 deadline misses per 60 s, each a single-block stall (peak 80-140 %), not tied to buffer size or phase: same intermittent pattern as task 2; cause not proven.

## Honest limits (untested / unknown)
- Instruments are a test stand-in (8 saw voices + low pass), not the shipped PolySynth (needs JUCE; CMake not in Owns). Shipped-synth/sampler cost at 32-64 tracks: untested.
- Offline export graph carries no inserts, so effects are not in the export hash.
- Disconnect is simulated by the service test hook; physical unplug and audible continuity after reopen: untested.
- cp3 (1 h soak at 64/128 on an idle PC) not run: PC in use, two-hour hold of the lane; R8 stays "partial, not passed".
- REAPER reference: partial/untested (no software installed).

## Decisions
Codex decision: used a stand-in MonoSource rather than editing CMake to link JUCE (safest, in Owns); labelled it in code, md and report.

## Follow-ups
- cp3 idle soak: `npm run soak:rt:1h64` / `soak:rt:1h128` when the owner can leave the PC idle (needs owner scheduling, not a task).
- Shipped PolySynth many-track cost would need a JUCE-linked bench target (CMake change) - suggest a small task if wanted.

Manager: delete: none.
