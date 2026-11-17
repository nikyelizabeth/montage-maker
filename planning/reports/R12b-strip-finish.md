# R12b-strip-finish (MX-6 finish: de-esser, saturation, strip presets)

Agent: claude-opus
Result: done

## Journey status
Music Studio mixing journey: a voice track can now be de-essed in the app (add De-esser, export, Ctrl Z). Passing journeys unchanged: full npm test 0 fail, test:rt ALL PASSED, sidechain/compat/preset suites green.

## What and why
Scope check first: two of the three goal items were already built before this task.
- **Saturation**: built-in type 10 (3589d) with DSP, oversampling, editor, three presets and native fixtures (dsp_test "saturation"). Nothing to add; the help page points to it.
- **Strip presets (protected, encrypted)**: `src/shared/music/trackPresets.ts` + `src/main/trackPresetStore.ts` (strip and track presets per profile, `trackpresets.enc` sealed with the data key on a protected profile, plug-in state from a protected project refused unless the profile is encrypted). Nothing to add; the help page points to docs/help/music/track-presets.md.
- **De-esser**: missing. Built here.

Checkpoint 1 (commit e8e3411bf): de-esser DSP + protocol + editor + fixtures + undo + help.
- Native `FxType::DeEsser = 15` (Dsp.h, kTypeCount 16): linked peak detector above Frequency (2–12 kHz, 24 dB/oct Butterworth), Threshold -60..0 dB, Range 0..24 dB, Release 10..500 ms, attack 0.5 ms, everything over the threshold removed (up to Range). Mode Split = a high shelf at Frequency whose gain is the reduction (at 0 dB its coefficients are b == a, so below the threshold the output equals the input bit for bit); Wideband = gain on the whole signal; Listen = the detector band. No latency, no heavy buffer, no allocation. RT-safe (audio thread only; filters re-designed per block from the snapshot, shelf only when the reduction changes).
- Protocol 32 (`DE_ESSER_PROTOCOL`, field-level: only a request with kind 15 needs it); `MAX_INSERT_KIND` 15; version pins updated in 7 suites.
- `INSERT_PARAMS.deEsser` with units/ranges, 3 factory presets (Voice de-ess, Bright voice de-ess, Gentle wideband de-ess) as preset file version 2.
- Editor: the shared table-driven editor (Mode segmented, Listen switch); `FxVisual` readout `deEssReadout`.
- Help: docs/help/music/strip-de-esser.md (+ effects.md, README, COVERAGE).

Checkpoint 2 (this commit): app harness + shot + chip label + preset bank.
- planning/app/checks/strip-de-esser.mjs (desktop mode, null clock, 48 kHz).
- `src/shared/mixerView.ts` CHIP_LABEL: short names for every type added after 1.6.10 (P-EQ, Chorus, Flanger, Sat, Utility, Conv, De-ess). Found in the harness shot: the strip showed the raw id "deEsser" (and would for parametricEq, saturation, convReverb… before).
- Bank files assets/music/presets/inserts/factory.deess*.json (strip parity test); bank-index.json left at 43 like the convolution reverb presets (precedent).
- Help image docs/help/music/images/strip-de-esser.png (real shot, Light 1366x768).

## Tests (real output)
- Native dsp_test via `test/dspEngine.test.ts`: 1/1 pass. De-esser lines: wideband 8 kHz at -10 dBFS: -5.97 dB (range 6), -11.95 dB (range 12); listen 9 kHz -0.09 dB, 300 Hz -105.9 dB; below-threshold bit-identical (split + wideband), loud 300 Hz does not trigger; split 300 Hz within 0.1 dB and 9 kHz cut 4..7 dB (the first design, x - (1-g)·HP, only gave -1.66 dB and failed: replaced by the dynamic shelf); 64/128/333/480 blocks bit-identical; engine chain latency 0, no allocation.
- `npm run test:rt`: ALL PASSED (0/1/3 workers).
- Targeted TS: stripDeEsser 7/7, stripDeEsserEditor 3/3, insertEditor/audioInserts/audioInsertsCompat/protocol suites 109/109 (first run), builtinFxWiring + presetsLoad + stripSummary pass after updating the pinned kind 15 -> 16 and preset count 49 -> 52.
- Full `npm test`: 5332 tests, 5324 pass, 0 fail, 8 skipped.
- `npm run build`: ok. `npm run typecheck`: clean.
- `npm run test:native`: **partial**. It was stopped at the 20-minute background limit after 106 pass / 2 fail. Both failures are unrelated to this change: "WASAPI enumeration timing (late reply vs hang)" (timing under load) and "CLAP unit in the real plugin host" (`FAIL: moved; size held (plugin cannot resize)`, editor window). Re-run alone: clapHostNative + audioServiceNative 8/8 pass. Live == export for the built-in inserts (audioRenderNative, incl. saturation/utility/peq) passed in the full run. The suites after the cut-off were not reached in this session.

## In-app checks
`planning/hw.ps1 check planning/app/checks/strip-de-esser.mjs` passAll at 1366x768 and 1440x900:
- strip chip "De-ess"; exported mix: 8 kHz bursts -10.01 -> -14.69 dBFS (-4.68 dB, range 6), 300 Hz voice under the burst -0.000 dB and between bursts 0.000 dB;
- editor keys freq/threshold/range/release/mode/listen, Split, Listen off, readout "Over -30 dB above 6.0 kHz: turns the highs from 6.0 kHz down by up to 6.0 dB", inside the dialog;
- Wideband stored as mode 1 (readout "the whole signal"), Ctrl Z gives Split back (one undo step);
- 14 shots: planning/app/shots/strip-de-esser-{mirage,studio,hardware,light,gray,pink,hc}-{1366x768,1440x900}.png. Read: mirage, light, hc (1366), hardware, pink (1440): labels readable, controls inside the dialog, chip readable.

## Self-review (no board: the shared effect editor is the reference)
| element | expected | app | result |
|---|---|---|---|
| Strip chip | short name like "Comp" | "deEsser" (first run) | fixed: "De-ess" |
| Readout | under the knobs (help text) | above the knobs (shared visual slot) | help text corrected |
| Mode | segmented like Saturation | Split / Wideband segmented | ok |
| Listen | switch like Auto gain | switch | ok |

## Deviations / decisions
- Touched files outside `Owns:` because a new built-in type must move native ids, protocol, graph and the shared table together (BUILTIN-FX-FORMAT rule (a)): Dsp.h, Main.cpp, audioInserts.ts, audioProtocol.ts, audioGraph.ts, mixerView.ts, FxVisual.tsx, insertEditorModel.ts, the protocol-pin tests, assets bank files. Overlap-ok: yes on the task.
- planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md had uncommitted manager text on entry; not committed by me. **Manager:** please append the row `deEsser | 15 | R12b-strip-finish` to table (a).
- No mid/side, no sidechain key and no live gain-reduction reading on the de-esser (listed in the help Limits).
- docs/MAP.md was dirty on entry (file counts); left to the runner's MAP regeneration.

## Follow-ups
- planning/queue/3712b1-UIREVIEW-R12b-strip-finish.md (Size medium UI task -> independent review).
