# Task (PROPOSED — not queued; manager places after reviewing HW-SCARLETT-TEST-PLAN)

Status: proposed
Model: sonnet
Agents: claude, cursor
Id: HW-SCARLETT-2-wasapi-automated
Release: process / hardware QA (proposal)
Lane: B
Size: large
Depends: HW-SCARLETT-1-format-probe
Owns: native/audio-service/test (device soak/sweep harness), test/native (if TS wrappers), package.json scripts only, docs/benchmarks, docs/hardware/QA-MATRIX.md (fill WASAPI cells), planning/reports
Must-not-touch: engine changes solely to improve synthetic scores; ASIO publish path; drivers/firmware; stable data
Tests: typecheck; test:native / soak scripts via planning/hw.ps1; QUIET checks recorded

# Goal
Automated WASAPI **shared + exclusive** suite on Scarlett Solo: playback, recording, full-duplex (in+out with input monitoring), channel mapping (impulse L-only → capture L-only), rate/buffer sweeps while stopped, and in-process rate switch while running where the API allows. Use buffers/rates from HW-SCARLETT-1. Solo mapping: mic=Analogue1/L, line/inst=Analogue2/R.

## Checkpoints
1. QUIET + idle + pre-check; open Speakers + Analogue 1+2; 60 s playback and 60 s record at default matrix cell (proposal: 48 kHz / 128 if offered else nearest). Done when: 0 crash; metrics logged.
2. Full-duplex + channel-map fixture. Done when: L/R mapping correct in report with quoted hashes or peak-per-channel.
3. Stopped sweep: each supported rate × buffer ≥60 s play+record; mark unsupported cells. Done when: matrix WASAPI playback/record/duplex columns filled or "fail"+metrics.
4. Running rate-switch attempts (engine-initiated); log glitch/xrun. Done when: row per attempt.
5. Report + end QUIET. Pass bars: no crash; 128-frame cells aim 0 overruns in short runs (full 1 h is HW-SCARLETT-5).

## Manager decisions already made (plan)
- Solo channel map as in HW-SCARLETT-TEST-PLAN §1.
- Contaminated = INVALID.
- External Focusrite Control rate changes are owner-manual (HW-SCARLETT-7), not this task.
