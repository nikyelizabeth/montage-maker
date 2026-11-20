## STATE (updated 2026-11-19 by claude-opus)
Last commit: 5763c9359 UIREVIEW-UI-builtin-fx-editors-dynamics-time: FAIL (...); fix task queue/3589i1a, then last review 3589i1b (claude-opus)
Done: stale re-promotion closed. FIX-builtin-limiter-overload-ceiling was finished 2026-11-13 in a8179f751 (ancestor of HEAD, verified with git merge-base --is-ancestor): overload case -1.050 dBTP, TP limiter CPU 1.29 %, test-rt ALL PASSED, app stress -1.063 dBTP 21/21; report planning/reports/FIX-builtin-limiter-overload-ceiling.md (Agent: claude-opus, Result: done).
Next action: none; runner picks the next queue file. Manager: delete any stale queue copy of this task so it is not re-promoted again.
Failing: none (no code changed; no tests run for this closure)
Files in progress (uncommitted): none of mine. Pre-existing dirty paths (CODEX-LOG.md, planning/app/checks/*, planning/app/shots/*, deleted ALERT-A-stray-renderer-music-folder.md, etc.) left uncommitted.

# Task

Status: done
Output: already done (a8179f751)
Model: opus
Agents: claude-opus
Id: FIX-builtin-limiter-overload-ceiling
Release: 1.6.11
Lane: A
Size: small
Depends: QA-builtin-fx-song-journey-cpu-licences
Owns: native/audio-service/src/Dsp.h (limiter only), native/audio-service/test/dsp_test.cpp, test/dspEngine.test.ts, docs/help/music/effects.md (Limits), planning/reports/FIX-builtin-limiter-overload-ceiling.md
Must-not-touch: other insert types, graph/wire format, renderer UI
Tests: typecheck; `node --import ./test/ts-hooks.mjs --test test/dspEngine.test.ts`; `npm run test:native` via planning/hw.ps1 test-native; planning/hw.ps1 test-rt; the harness check below
Patent: none known

## Goal
The built-in limiter must never leave the exported file above its ceiling, even against a large overload. Found by QA-builtin-fx-song-journey-cpu-licences.

## Evidence (real output, 2026-11-13)
`planning/app/checks/song-with-builtin-fx.mjs`, stress stage: four copies of a hot clip (each about -0.4 dBFS, so the sum is about +11 dB over the ceiling) on four tracks, only `Master limiter -1 dBTP` (ceiling -1, release 80 ms, look-ahead 2 ms, true peak) on the master, exported 24-bit WAV:
`FINDING stress: master limiter alone, hot sum -> {"samplePeakDb":-0.767,"truePeakDb":-0.69}`
Both the sample peak (0.23 dB over) and the true peak (0.31 dB over) exceed -1. With the full song chain in front of it the same limiter passes (true peak -1.051 dBTP).

## Checkpoints
1. Reproduce headless: add a case to `dsp_test.cpp` (true-peak limiter, -1 dBTP, 2 ms look-ahead, 80 ms release, input +11 dB over the ceiling from sample 0, with clicks): measure the output sample peak and a 4x true peak. Done when the case fails today with the numbers above.
2. Fix inside the limiter only (for example: look-ahead window long enough for the gain ramp to reach the needed reduction before the peak, or a final hard stage that scales a block, never a clip that adds distortion unannounced). Offline == real time stays bit-identical (rt_test graph chains), no allocation in render, latency reporting stays correct (PDC). Done when the new case passes with output true peak <= ceiling + 0.01 dB, all existing dsp/rt tests pass, and the CPU of the true-peak limiter stays <= 3 % at 48 kHz / 128 frames.
3. Re-run the harness check: the stress line reads INFO, 21/21 pass. Update the help Limits paragraph (remove the overload caveat or state the new bound). Report with real output, `Agent:`, `Result:`.

## Manager decisions
- Native DSP: this task may touch Dsp.h's limiter only. A change to defaults of the factory preset (e.g. look-ahead 2 -> 5 ms) is allowed if the limiter itself cannot reach the ceiling at 2 ms and it is stated in the report; a format change is not.
