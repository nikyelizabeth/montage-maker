# NATIVE-builtin-fx-parametric-eq (3589c), 1.6.11

Agent: claude-opus
Result: done

## Journey status
No journey changes. The parametric EQ plays, records and exports through every existing path (graph chains, live `setInsert`, offline render). It is **not offered in the insert strip's add menu or preset list** until its editor lands (3589h). Projects that contain it load, play and export. Existing chains are unchanged, bit for bit.

## What and why
New built-in insert type `parametricEq` (native id 9), approved under the G4 format note (planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md):
- **Layout:** 29 parameters.
  - 6 bands, each `[shape, Hz, dB, Q]`. Shape is 0 off, 1 bell, 2 low shelf, 3 high shelf or 4 notch.
  - High-pass slope and Hz. Slope is 0 (off) or 6/12/18/24/36/48 dB/oct, Butterworth; odd orders use a first-order stage.
  - Low-pass slope and Hz, on the same terms.
  - Output gain in dB.
- **Defaults:** flat bands (low shelf, 4 bells, high shelf), both filters off, output 0 dB. This is a bit-exact passthrough.
- **DSP:** `native/audio-service/src/BuiltinEq.h`, own code. RBJ cookbook biquads in double precision, through the existing `Bq` in Dsp.h.
  - Smoothing runs on 16-frame sub-blocks counted from the processor's reset, so the output does not depend on the block size.
  - Frequency and Q glide in log2 and gain in dB, linearly over 20 ms.
  - A shape or slope change fades that section to dry over 10 ms, swaps it on a clean state, then fades it back in over 10 ms.
  - A flat band is skipped once its state has decayed.
  - No allocation, locks or logging on the audio thread. Denormals are handled by the existing `ScopedNoDenormals` in the engine.
- **Format (G4 note):**
  - `kParams` 16 -> 32, `kTypeCount` 9 -> 10, `MAX_INSERT_PARAMS` and `MAX_GRAPH_INSERT_PARAMS` 32, `MAX_INSERT_KIND` 9.
  - Protocol 22 -> 23 (TS + native). The version check is per field: only a `setInsert` or `setGraph` chain with kind > 8 or more than 16 params needs 23.
  - Every new parameter is marked `automatable` for 3589g. Choice parameters carry `steps`/`stepLabels`, and `insertProblem` refuses values that are not one of the choices (never clamped).
- **Backup before the first save that grows the format (G4 (f), manager note 4):** `chainFormatGrowsOnSave(old, new)` in audioInserts.ts. `writeProjectTo` (src/main/index.ts) backs the file up when the new music section uses a type or appended params that 1.6.10 does not know and the file on disk does not.
- **Presets:** 6 factory presets, all preset file version 2 per G4 (e) (`presetFileVersion`):
  - Vocal presence (parametric)
  - Kick tighten
  - Bass clean-up
  - Air
  - Low-cut 80 Hz
  - Telephone (parametric)

  They are in assets/music/presets/inserts, bank-index (24 inserts) and `FACTORY_PRESETS`.
- **Licence:** docs/THIRD-PARTY-AUDIO.md row "Built-in parametric EQ: own code, RBJ cookbook formulas (public domain)".

## Codex decisions (safest option, recorded)
- **6 bands, not 8.** 8 bands would need 8×5 + 2×2 + 1 = 45 values, which is more than 32. The manager's note forbids packing and allows 6 bands. On/off is shape value 0 and filter off is slope 0. These are plain choice values, not packed values.
- **Hidden from the add menu and preset list** (`insertTypeInMenu`). The generic strip sliders cannot hit the shape and slope steps, so changes would be refused. Hiding an unfinished UI is safer than showing a broken one. 3589h builds the editor and removes the filter.
- **No music format version bump** in this task. 3589c only adds a new type and changes the meaning of no existing saved data. A bump would make a pre-3589c 1.6.11 build show the whole music section read-only, when today it shows just this effect as "unavailable". The bump stays with the first task that appends params to an existing type (3589d), as G4 (c) and (f) describe.
- **Fixture rename.** `test/fixtures/inserts/chains-newer.json` used `parametricEq` as its imaginary future type, which now exists. The master entry was renamed to `multibandEq`, so it is still an unknown type with 22 params and the test keeps its purpose. The new fixture `chains-1.6.11-peq.json` holds what this build saves.

## Deviations from Owns / Must-not-touch (minimal, required)
- `src/renderer/src/components/music/InsertStrip.tsx`: added the `parametricEq` name to the `NAMES` record (needed by typecheck) and filtered the menu with `insertTypeInMenu`. No editor work; that is 3589h.
- `src/shared/audioProtocol.ts`, `src/shared/audioGraph.ts`, `native/audio-service/src/Main.cpp` (protocol 23 only): the G4 note says these move in the same commit as `kTypeCount` and `kParams`.
- `src/main/index.ts`: one condition for the format-growth backup (G4 (f)).

## Tests (real output)
- `npm run typecheck`: clean.
- **Insert, compat and preset tests:** `node --import ./test/ts-hooks.mjs --test test/audioInserts.test.ts test/audioInsertsCompat.test.ts test/presetsLoad.test.ts`: tests 27, pass 27, fail 0.
- **Native DSP fixtures:** `test/dspEngine.test.ts`, running mm-dsp-test: pass, ALL PASSED.
  - **(a)** Bell +6 dB @ 1 kHz, Q 1, is within ±0.1 dB of the analytic RBJ response at 10 frequencies, 50 Hz to 10 kHz.
  - **(b)** HP 24 dB/oct is -24 ±0.5 dB one octave below the cutoff, and -3 dB at the cutoff.
  - **Slopes:** LP 6/12/18/24/36/48 dB/oct match Butterworth one octave above the cutoff within 0.6 dB and are flat in the passband.
  - **Other shapes:** shelves, notch and output gain behave as set.
  - **(c)** All bands off, and the defaults, are bit-identical passthroughs.
  - **Block size:** constant parameters give bit-identical output for 64/128/480/512/4096-frame blocks.
  - **Gain jump:** 0 -> +12 dB reaches the target within 25 ms, and no sample step exceeds the final sine's slope.
  - **Switches:** shape (bell -> notch -> off) and HP slope (24 -> 48 -> off) changes are click-free.
  - **Bypass:** bypass and re-enable inside a Chain give identical output for 64/480/512/1920-frame blocks.
  - **Engine:** a track with the parametric EQ allocates nothing in render and gives identical output at 64/480/4096 frames.
  - **Old chains unchanged:** the pre-change 6-insert chain hash `daa8d99c964ce2c3`, recorded before kParams went 16 -> 32, is unchanged and now pinned in the test.
- **Native service parity (checkpoint 4):** `node ... --test-name-pattern=3589 test/native/audioRenderNative.test.ts`: tests 2, pass 2.
  - Parametric EQ on a track and the master: the offline render float hash equals the real-time capture (256-frame device blocks).
  - A live `setInsert` of kind 9 reaches the next export, with the same bits as the graph.
- `npm run build:native`: ok. The first MSBuild pass ran out of memory (OutOfMemoryException); the script reconfigured, retried and completed.
- `npm run test:native`: tests 113, pass 111, fail 0, skipped 2.
- `test/rtEngine.test.ts` (rt_test, which includes the allocation fixtures):
  - Passed alone in 26.1 s.
  - Timed out at the wrapper's 50 s limit once during the full suite and once alone right after it. Every check it printed passed, and the slowest callback was 10.4 ms, so the PC was loaded.
  - Passed again alone in 36.6 s.
  - Recorded as load-sensitive: the wrapper timeout is 50 s.
- **Full `npm test`:**
  - Run 1: one failure, `builtinFxWiring.test.ts`, which expected kind 9 to be unknown. It now checks kind 10 plus a 33-parameter refusal and passes 4/4.
  - Run 2: tests 4480, pass 4476, fail 1 (the rtEngine timeout above, which passed on rerun), skipped 3.
- `npm run build`: ok.
- `npm run docs:map`, then `docs:map:check`: "docs/MAP.md is current."

## CPU (checkpoint 4)
One stereo instance with all 6 bands boosted and HP and LP at 48 dB/oct, measured on this PC (shared with other lanes):

| rate | 64 frames | 128 frames | 512 frames |
|---|---|---|---|
| 44.1 kHz | 0.484 % | 0.497 % | 0.482 % |
| 48 kHz | 0.500 % | 0.497 % | 0.499 % |

Budget is 1.5 % of one core at 48 kHz / 128 frames; measured 0.497 %, within budget. The figures above are from the last run; earlier runs gave 0.45–0.58 %.

## Review
senior-engineer (sonnet) reviewed the smoothing design once: **no blockers**. RT-safe, the state machine is correct, and output does not depend on block size for constant parameters.

Accepted and done:
- Cache the raw parameters, so log2 is skipped when nothing changed.
- A bypass/re-enable block-size test.
- A slope-switch click test.
- Document that bit-identity is claimed for constant parameters only; under automation a glide may start up to one host block later in real time.

Deferred risks, noted only:
- The 20 ms glide is fixed, so an extreme 10-octave sweep at high Q can sound gritty; normal drags do not. Possible later: stretch the ramp for large log2 distances.
- A freshly reset low-pass below about 100 Hz settles slowly, so its 10 ms fade-in can show a brief low-frequency dip. Cosmetic.

## Not done / follow-ups (already queued)
- Editor UI, menu exposure and the help page: 3589h. "A user-visible feature is not done without its help page" applies when it becomes visible there.
- Automation of `insertParam` by key: 3589g. The table already marks every parameter automatable.
- G4 note table: parametricEq was already listed there as id 9 / 3589c. The note file had uncommitted manager edits on entry, so I did not edit it. Facts to append: 29 params, 6 bands, protocol 23.

## Files
`native/audio-service/src/BuiltinEq.h` (new), `native/audio-service/src/Dsp.h`, `native/audio-service/src/Main.cpp`, `native/audio-service/test/dsp_test.cpp`, `src/shared/audioInserts.ts`, `src/shared/audioGraph.ts`, `src/shared/audioProtocol.ts`, `src/main/index.ts`, `src/renderer/src/components/music/InsertStrip.tsx`, `assets/music/presets/inserts/factory.peq*.json` (6 new), `assets/music/presets/bank-index.json`, `docs/THIRD-PARTY-AUDIO.md`, `docs/MAP.md`, `test/audioInserts.test.ts`, `test/audioInsertsCompat.test.ts`, `test/presetsLoad.test.ts`, `test/dspEngine.test.ts`, `test/builtinFxWiring.test.ts`, `test/native/audioRenderNative.test.ts`, `test/fixtures/inserts/chains-newer.json`, `test/fixtures/inserts/chains-1.6.11-peq.json` (new), protocol-version asserts in `test/asioDevices`, `test/audioProtocolV2`, `test/automationWire`, `test/pluginSlotProtocol` and `test/pluginStateProtocol`.
