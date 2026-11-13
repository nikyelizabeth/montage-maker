# QA-builtin-fx-song-journey-cpu-licences

Agent: claude
Result: done (one finding queued: 3589ja)

Journey status first: **"mix a song with built-in effects and export it, no plugins" passes end to end** (create song, 4 tracks, effects on 3 tracks + master, one automated EQ band, save, export mix, reopen). Never regressed an earlier stage.

## Checkpoints
1. **Journey** — `planning/app/checks/song-with-builtin-fx.mjs` (new, fresh temp profile, project only in `%TEMP%\mm-song-fx`, never a shared fixture). `planning/hw.ps1 check ...`: **`song-with-builtin-fx: 21/21 passed`**. Real lines:
   - vocal: `Vocal presence (parametric)` (EQ) + `Vocal leveler` (compressor), `Show automation lane` on the first EQ parameter -> lane `insertParam b1freq` on `trk-1`; drums: `Noise gate (drums)` + `Gentle warmth` (saturation); bus (track 3): `Quarter echo` (delay, tempo-synced 1/4) + `Plate-ish` (reverb); master: `Master limiter -1 dBTP`.
   - Saved file (Save as via test hook): `{"tracks":[["parametricEq","compressor"],["gate","saturation"],["delay","reverb"],[]],"master":["limiter"],"lanes":[insertParam b1freq]}`.
   - `PASS export mix succeeds (no "Saved insert effects" refusal)` (job `done`, error null).
   - `PASS exported true peak <= -1 dBTP` -> `samplePeakDb -1.06, truePeakDb -1.051` (24-bit WAV, 6 s, measured by the script: sample peak + 4x windowed-sinc true-peak estimate, +0.1 dB tolerance for the estimate; the engine's own meter is not exposed to the renderer).
   - `PASS reopen restores every insert (Effects dialogs)` `{"0":["parametricEq","compressor"],"1":["gate","saturation"],"2":["delay","reverb"],"master":["limiter"]}`; `PASS reopen restores the automation lane ["b1freq"]`.
   - Screenshots (committed, `git add -f`): `planning/app/shots/song-fx-1-tracks-1366x768.png`, `-2-vocal-eq-lane-`, `-3-master-limiter-`, `-4-mixer-`, `-5-exported-`, `-6-reopened-`. Read 4 and 6: chains on all strips, the EQ automation lane under Audio 1, "Saved" after reopen.
   - The 4th track stays dry (the "bus" is track 3; there is no separate bus-track type in this flow).
2. **Parity** — `planning/hw.ps1 test-rt` (mm-rt-test): `ALL PASSED`. "graph chains: 3-track song with EQ/compressor/limiter/delay/reverb, offline == real-time at 64/128/512": `max |diff| 0` at block 64, 128, 512, at engine workers **0, 1 and 3**; "3589g: built-in parameter + dry/wet lanes ... live == offline at 64/333/512"; "multicore: 64-track bus/send/insert fixture is bit-identical at 0, 1, 2, 3 and 7 workers; no allocation on any thread". `planning/hw.ps1 test-native`: `tests 120, pass 118, fail 0, skipped 2`, incl. "3589a: built-in inserts ... real-time capture equals the offline render" and "real-time path (headless fixed clock, captured) equals the offline render: 0 LSB". Tolerance used: none needed (bit-identical).
3. **CPU table** — `node --import ./test/ts-hooks.mjs --test test/dspEngine.test.ts` (mm-dsp-test), % of one core per stereo instance, **not a quiet PC** (the other lane may have been running; numbers are marked contaminated/noisy, no soak claim; I did not create `planning/QUIET` because agents cannot remove it). Budgets from the NATIVE task reports.

   | type (instance) | 44.1k/64 | 44.1k/128 | 44.1k/512 | 48k/64 | 48k/128 | 48k/512 | budget @48k/128 |
   |---|---|---|---|---|---|---|---|
   | parametricEq (6 bands + HP/LP 48 dB/oct) | 0.442 | 0.472 | 0.459 | 0.489 | 0.486 | 0.494 | 1.5 % ok |
   | compressor (RMS, key HP) | 0.205 | 0.187 | 0.242 | 0.211 | 0.207 | 0.202 | 1 % ok |
   | gate (look-ahead 5 ms, key HP) | 0.148 | 0.142 | 0.141 | 0.158 | 0.158 | 0.151 | 1 % ok |
   | limiter, sample peak | 0.070 | 0.070 | 0.082 | 0.076 | 0.076 | 0.111 | 1 % ok |
   | limiter, true peak | 1.000 | 0.998 | 1.012 | 1.099 | 1.081 | 1.073 | 3 % ok |
   | delay (synced, right offset) | not measured | not measured | not measured | 0.098 | 0.094 | 0.093 | 1 % ok |
   | reverb (3 s, pre 40 ms) | not measured | not measured | not measured | 0.419 | 0.414 | 0.414 | 4 % ok |
   | chorus (4 voices) | not measured | not measured | not measured | 0.557 | 0.552 | 0.549 | 1 % ok |
   | flanger | not measured | not measured | not measured | 0.240 | 0.232 | 0.273 | 1 % ok |
   | saturation soft 1x | not measured | not measured | not measured | 0.156 | 0.162 | 0.170 | 2 % ok |
   | saturation soft 2x | not measured | not measured | not measured | 0.666 | 0.659 | 0.761 | 2 % ok |
   | saturation soft 4x | not measured | not measured | not measured | 1.141 | 1.165 | 1.220 | 2 % ok |
   | saturation tube 4x + tone | not measured | not measured | not measured | 1.322 | 1.353 | 1.369 | 2 % ok |
   | utility | not measured | not measured | not measured | 0.039 | 0.035 | 0.037 | 0.3 % ok |

   Every measured type is inside its budget. **Gap (deviation):** delay, reverb, chorus, flanger, saturation, utility are only measured at 48 kHz because `dsp_test.cpp` (native DSP code, must-not-touch here) only loops 48 kHz for them; the 44.1 kHz columns need a test-only edit in `dsp_test.cpp`, a separate small task, not a failure (the algorithms are rate-independent loops, where both rates are measured they differ by at most about 0.1 percentage points). **Journey project total:** the app run has no per-effect CPU readout; the status bar showed `CPU 56-64 %` with the full chain loaded but the machine was shared and no audio device was open ("Audio: unavailable"), so it is not a valid figure. Native 64-track multicore fixture: `perf timing ... median overhead +0.92 % (0 workers), -0.58 % (3 workers)`.
4. **Licences and docs**
   - `docs/THIRD-PARTY-AUDIO.md`: every insert type now has a row (new row for `eq` / `highpass` / `lowpass`; existing rows for dynamics, parametric EQ, delay/reverb/chorus/flanger, saturation, utility). All own code; references are public domain or textbook (RBJ cookbook, Schroeder 1962, Kaiser 1974, ITU-R BS.1770-4). `git grep` over `Dsp.h` + `BuiltinEq.h` for freeverb/gpl/speexdsp/stk/zita/calf: only one hit, a comment naming the Schroeder/"Freeverb" comb/allpass *topology* (`Dsp.h:801`); no code from it. No GPL source.
   - `docs/help/music/effects.md` final pass: new section "Mix a song with built-in effects and export it" with a real screenshot (`docs/help/music/images/song-with-builtin-fx.png`, copied with `npm run help:shot`); corrected a false sentence found by the journey (a factory preset added from **+ Insert** opens closed, not open); added the limiter-overload limit below.
   - `docs/DAW-FEATURE-MATRIX.md` rows E ("Inserts..." and "Built-in effects") updated with the evidence and 1.6.11.
5. This report, `Status: done`, log line.

## Finding (queued, not fixed here: native DSP is must-not-touch)
The stress stage of the journey check (master limiter `-1 dBTP`, 2 ms look-ahead, alone, four hot clips summed ~+11 dB over the ceiling): `FINDING stress ... {"samplePeakDb":-0.767,"truePeakDb":-0.69}` — the export ends 0.23 dB (sample) / 0.31 dB (true peak) above the ceiling. With the full song chain in front the same limiter passes (-1.051). Severity: medium (loud-mix edge; the song journey itself passes). -> `planning/queue/3589ja-FIX-builtin-limiter-overload-ceiling.md` (Opus, before 3590); the help page states the limit meanwhile.

## Tests (real output)
- `npm run typecheck`: clean.
- `npm test`: `tests 4709, pass 4703, fail 0, cancelled 0, skipped 6`.
- `planning/hw.ps1 test-native`: `tests 120, pass 118, fail 0, skipped 2`. `planning/hw.ps1 test-rt`: `ALL PASSED`.
- `npm run build`: ok.
- Harness `song-with-builtin-fx.mjs`: `21/21 passed` (final run of 4; the three earlier runs failed on script bugs: strip chip selector, preset-added editor closed, live session not yet written; the results quoted above are from the final run).
- `npm run docs:map`: not run (no source/contract change: new check script, docs, queue file only).

## Deviations / decisions
- Codex decision (Claude): true peak measured by the script (4x sinc) rather than "the engine meter": the engine meter is not reachable from the renderer; +0.1 dB tolerance recorded.
- Stress finding is recorded as INFO/FINDING (does not fail the check) because the task's pass criterion is the song journey; the follow-up task makes it a pass criterion.
- `git status` was not clean on entry (many modified `planning/` files from earlier runs); I committed only my own paths.

Manager: delete: none.
