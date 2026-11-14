# NATIVE-builtin-fx-saturation-utility — report
Agent: claude-opus
Result: done

Journey: no journey change. Both new effects are hidden from the insert strip menu until their editors (3589h); saved projects that contain them load, play and render. Chains without them send byte-identical requests (protocol 25 is field-level).

## What / why
Two everyday built-in inserts, own code, per the approved G4 format note (planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md: native ids 10 and 11).

- `saturation` (native 10, 6 params): mode soft clip / tape / tube (asymmetric, 5 Hz DC blocker) / hard clip, drive 0..36 dB, tone tilt -12..12 dB (shelves at 1 kHz), output -24..24 dB, auto gain (divides by the drive), oversampling 1x / 2x / 4x. Oversampling: own Kaiser-windowed half-band FIRs (`designHalfBand`, `HalfBand2x` in Dsp.h; 87 taps at 2x, 27 at 4x, coefficients computed once on the control thread from Fx's constructor; state in fixed arrays, nothing allocated in process). Latency reported to PDC: 0 / 43 / 50 frames (sample-rate independent; 4x adds one 2x-rate frame so the latency is whole frames). Soft clip is linear below 0.5 with a C2 tanh knee, so drive 0 dB is exactly transparent at 1x.
- `utility` (native 11, 8 params): gain -100 (= silence) .. +24 dB, balance -100..100 %, width 0..200 % (mid/side in double, the exact maths of `src/shared/music/stereoWidth.ts`), invert L, invert R, mono, swap, DC filter (5 Hz). Gain, balance and width glide per sample (~5 ms, snapped to the target, starts at the target after reset so constant settings are bit-exact and block-size independent).
- Wiring: `INSERT_TYPES`/`INSERT_TYPE_ID`/`INSERT_PARAMS`/`DEFAULT_MIX` (+ `SATURATION_LATENCY_FRAMES`), reserved-kind list now empty, protocol 25 (`SAT_UTILITY_PROTOCOL`, field-level: only requests that use kind 10/11 need it; native `kProtocolVersion` 25), InsertStrip names. Both types are in `NO_EDITOR_YET` (out of the add menu) like parametricEq/chorus/flanger.
- Presets (version 2, hidden until editors): Gentle warmth, Tape glue, Drive guitar (saturation); Mono check, Wide 150% (utility). JSON files + bank-index (43 inserts).
- Shared fixture: `test/fixtures/inserts/stereo-width-vectors.txt` (112 rows) is checked by `test/stereoWidth.test.ts` against `applyStereoWidth` (it prints the expected text if the file is missing/stale) and read by `mm-dsp-test` via `MM_FIXTURES_DIR` (CMake compile definition on the test target only).
- `test/fixtures/inserts/chains-newer.json`: its "unknown future type" was named `saturation`; renamed to `tapeEcho` so the forward-compat fixture still tests an unknown type.

## Checkpoints
1. Saturation — done. (a) drive 0 dB soft clip residual vs the latency-aligned input (1 kHz + 15 kHz sines at -12 dBFS): 1x -600 dBFS (bit-exact), 2x -125.9 dBFS, 4x -130.1 dBFS (budget -100). Impulse peak at exactly the reported latency for 1x/2x/4x. (b) 10 kHz (bin-centred, 9997.6 Hz) at -18 dBFS, +24 dB drive, 4x: largest non-harmonic component in 0..20 kHz -63.7 dBc (budget -60; 1x -13.8, 2x -41.2). (c) offline == RT bit-identical: 4 modes x 1/2/4x with tone, blocks 64/128/333 vs 480; engine render with saturation 4x + utility identical at 64/128/480 frames, no allocation in render, chain latency 50 frames.
2. Utility — done. 112/112 fixture rows exact (float-equal) against the TS reference; mono + invert R on L = R = exact silence; defaults bit-transparent; gain -100 = silence; swap exact; balance +100 = right only at unity; +6 dB gain within 0.001 dB; DC filter removes an offset within 1 s; offline == RT bit-identical.
3. Presets — done (5). CPU per stereo instance @48 kHz (mm-dsp-test, shared PC, not a pass/fail figure):

| instance | 64 | 128 | 512 frames | budget @128 |
|---|---|---|---|---|
| saturation soft 1x | 0.155 % | 0.158 % | 0.164 % | |
| saturation soft 2x | 0.651 % | 0.661 % | 0.737 % | |
| saturation soft 4x | 1.192 % | 1.162 % | 1.216 % | <= 2 % ok |
| saturation tube 4x + tone | 1.314 % | 1.405 % | 1.341 % | <= 2 % ok |
| utility (width 150, balance, DC filter) | 0.037 % | 0.035 % | 0.035 % | <= 0.3 % ok |

4. THIRD-PARTY-AUDIO rows (own code) — done; this report.

## Honest limits (measured, not hidden)
- Aliasing at 4x depends on the input level: 10 kHz at +24 dB drive (soft clip) gives -63.7 dBc at -18 dBFS input, but -46.9 dBc at -12 dBFS and -38.0 dBc at -6 dBFS (the shaper is then close to a hard clip; harmonics 19/21 fold back from 190/210 kHz). Tape -116.3, tube -74.2, hard clip -47.7 dBc (all at -18 dBFS, 4x). The checkpoint's -60 dBc holds for the -18 dBFS case it is tested with; hotter inputs need 8x or antiderivative anti-aliasing (proposal below).
- Switch parameters (mode, polarity, mono, swap, DC filter, oversampling) change instantly (oversampling also resets the stage, like other latency changes); only the continuous levels glide.

## Tests (real output)
- `npm run typecheck`: clean.
- Focused: audioInserts, audioInsertsCompat, presetsLoad, stereoWidth, builtinFxWiring, graphTempo, audioProtocolV2, asioDevices, automationWire, pluginSlotProtocol, pluginStateProtocol: 88 pass / 3 fail on the first run (old assertions: kind 10 as "unknown", negotiateVersion(25) = 24) -> fixed -> rerun of the 3 files 27 pass / 0 fail.
- `npm run build:native`: ok (one pre-existing C4244 warning in dsp_test testEq).
- `mm-dsp-test` via `test/dspEngine.test.ts`: 1 pass / 0 fail, ALL PASSED (1.6.10 goldens and every earlier processor check unchanged).
- Full `npm test`: 4489 tests, 4485 pass, 1 fail, 3 skipped. The failure is `test/securityVault.test.ts` "PIN length for the keypad: stored at setup (never the PIN), shown while locked, gone for passwords" (`false !== true` at line 371), in a file this task does not touch; rerun alone: 26 pass / 0 fail. Load-timing flake under the 8-way parallel suite. Flaky security tests count as bugs, so it is listed for the manager below; not quarantined.
- Service live == export (new, `test/native/audioRenderNative.test.ts`, one fresh service per case, capture after the PDC output latency like the 3589d test): saturation 1x tube + tone + utility (PDC 0), saturation 2x soft (PDC 43), saturation 4x tube + tone + utility (PDC 50): 3/3 pass, and each case differs from the dry render.
- `npm run test:native` (the same file list, dot reporter, so the summary is readable): 119 tests, 0 failures, exit 0. The 2 env-gated skips (real ASIO open, etc.) are unchanged. Before this task it was 114/0/2, plus the 3 new cases.
- `npm run build`: ok.
- `npm run docs:map` regenerated, `docs:map:check`: current.

## Finding during the service test (not a DSP bug)
The first version of the service test used the shared `liveAndExport` helper and failed for 2x/4x. Bisecting in fresh services showed every 1x setting matches. With oversampling, the live output is delayed by the PDC output latency, and `liveAndExport` does not pre-advance it. The 3589d gate/limiter test does pre-advance it, and the new test now does too. The earlier same-service mismatches came from running several configurations one after another on one track: a live chain keeps its state (tails, glides) across graph swaps, while an export starts clean. That is existing engine behaviour, so the new cases use one service each.

## Deviations
- Touched outside `Owns:` because the G4 note requires kind/protocol to move in the same commit: src/shared/audioGraph.ts (reserved list empty), src/shared/audioProtocol.ts (protocol 25), native/audio-service/src/Main.cpp (kProtocolVersion), src/renderer/src/components/music/InsertStrip.tsx (name map, required by `Record<InsertType>`), bank-index + 5 preset JSONs, docs/MAP.md.
- `MM_UPDATE_FIXTURES=1 node ...` and running `mm-dsp-test.exe` directly were refused in this session; the fixture is written from the test's printed expected text, and the native test runs through `test/dspEngine.test.ts` (its diagnostic filter now also shows residual/aliasing/vector lines).
- planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md was already dirty on entry; not committed (its table already lists ids 10/11).

## Manager: flaky security test
- `test/securityVault.test.ts` "PIN length for the keypad..." failed once inside the full parallel `npm test` and passed alone (26/26). Record it in docs/FLAKY.md at the next QA. A fix task should look for a timing assumption at line ~371.

## Follow-ups (proposal, not queued: scope is done)
- Saturation "HQ" option for hot inputs: 8x or first-order antiderivative anti-aliasing (ADAA) for soft/hard clip, target -60 dBc at -6 dBFS +24 dB drive. Same G4 rule: a new value of p5 (8) or an appended param.
- Editors for both types land with 3589h (queued 3499uh).

## Entry state
`git status` was not clean on entry (runner/manager planning edits: CODEX-TASK.md, CURRENT-RULES.md, planning/app/checks/*, BUILTIN-FX-FORMAT.md, etc., plus untracked native/audio-service/src/PluginHost.cpp.tail.txt and test/j2kProbe.scratch.test.ts). None of those are committed by this task.
