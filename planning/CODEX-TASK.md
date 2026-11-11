## STATE (updated 2026-11-11 by claude-opus)
Last commit: (this commit) DAW-GAP-MT1 cp3 (cp1+cp2 = c20b1bd3)
Done: cp1 (own code, DEPENDENCIES + THIRD-PARTY-AUDIO rows), cp2 (Loudness.h M/S/I/LRA/TP + MeterTap.h master tap; mm-loudness-test ALL PASSED), cp3 (protocol 11 loudnessTap/Read/Reset, `loudness` in meters, drops counted; audioLoudnessNative flood test passes)
Next action: cp4 QUIET soak analysis-on @128 (mm-rt-test soakbuf option `loudness`), then full npm test + build, report.
Failing: none
Files in progress (uncommitted): none

# Task (PROPOSED â€” not queued; 3495z / manager promote)

Status: ready
Model: opus
Agents: claude-opus
Id: DAW-GAP-MT1-meter-engine
Release: 1.6.11 late **or** 1.6.12 start (proposal: land tap+LUFS/TP core before mastering UI)
Lane: A
Size: large
Depends: existing peak/RMS meter rings; DAW-GAPS Â§2 licence decision (permissive in-process)
Owns: native/audio-service metering/analysis (new files ok), protocol meter payload, test vectors, docs/THIRD-PARTY-AUDIO.md / DEPENDENCIES.md
Must-not-touch: GPL libebur128 linked into mm-audio-service without owner licence review; UI scopes (MT2)
Tests: BS.1770 / EBU Tech 3341 fixtures within published tolerance; RT soak analysis-on; typecheck; test:native

# Goal
Lock-free **tap** from master (optional track): RT never runs LUFS/FFT. Off-RT compute **LUFS** M/S/I, **true peak** (â‰¥4Ã— OS), **LRA**. Cross-check offline with ffmpeg ebur128; do not claim bit-identity with ffmpeg.

## Checkpoints
1. Licence pick + vendor/own code recorded. Done when DEPENDENCIES/THIRD-PARTY-AUDIO rows exist.
2. Tap + LUFS/TP/LRA on fixtures (published vectors). Done when table of caseâ†’error in report.
3. Protocol events for UI; back-pressure drops counted (like meterDrops). Done when flood test stable.
4. Short QUIET soak analysis-on @128 â€” miss/overrun not worse than baseline (quote).

## Manager / owner decisions from plan
- Prefer permissive in-process live meters; ffmpeg for QA/Library only.

## Manager 2026-11-10 04:00
Placed from planning/replan/PLACEMENT-PLAN.md (start-now, version-independent).
