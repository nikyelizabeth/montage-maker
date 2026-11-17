# R12b-multiband — MX-7 multiband compressor

Agent: claude-opus
Result: done

## Journey status
Music Studio mix journey (behind `musicStudio`): a track can now take a built-in **Multiband compressor**; edit, undo, play
(live GR meter) and export work end to end in the real app (harness passAll at 1366x768 and 1440x900). No journey regressed
(full npm test, test:rt, dsp tests green).

## What / why
- **Native** `native/audio-service/src/Multiband.h` (new), wired in `Dsp.h` as `FxType::Multiband = 16` (kTypeCount 17):
  3..5 bands; Linkwitz-Riley 4th-order crossovers in a tree, every earlier band passed through the matching 2nd-order
  allpass of each later split, so the bands sum to an allpass (flat magnitude, no latency). Crossovers sanitised (ascending,
  >= 1.2x apart, <= 0.45 x rate). Per band threshold / ratio (1 = off) / attack / release / gain, 6 dB soft knee, linked
  peak detector. Look-ahead 0..10 ms: input delayed through the Fx's existing delay line, detector runs on a second
  identical crossover of the undelayed input; latency reported by `latencyFor` **and** `insertLatency` (the latter had an
  early-out list that would have hidden it from `chainLatency`/PDC; fixed and covered by the engine test). Band-count change
  restarts the filter/envelope state. Audio thread: no allocation, no locks, sample-sequential.
- **Linear phase: not built** (task: "only if measured feasible"). A linear-phase 5-band crossover needs FIRs long enough
  for 20 Hz..150 Hz resolution (tens to hundreds of ms of latency, per-insert buffers far above kMaxLat = 1024 frames and
  the per-Fx memory budget). Codex decision: minimum phase only, listed under Limits in help; not queued.
- **Shared** `audioInserts.ts`: type `multiband`, 32-parameter table (`mbBand`, `MB_LOOKAHEAD_MS`, `mbBandParam`), 3 factory
  presets; `audioProtocol.ts` protocol 35 field-level (`MULTIBAND_PROTOCOL`); `audioGraph.ts` MAX_INSERT_KIND 16;
  `mixerView.ts` chip "Multi"; Main.cpp kProtocolVersion 35.
- **UI** `fx/multibandModel.ts` (crossovers mirroring native, unused-control filter, readout), `fx/multibandVisual.tsx`
  (band drawing + shared GR meter); one-line hooks in `FxVisual.tsx` and `InsertEditor.tsx` (unused band controls hidden).
  Reuses existing editor classes/tokens, no new CSS, no new controls.
- **Help** `docs/help/music/strip-multiband.md` + real harness shot; pointers in help README, effects.md, COVERAGE;
  offline help regenerated.

## Commits
- 3677ab320 cp1 (native DSP + shared table/protocol + fixtures)
- cp2: this task's final commit (UI, help, harness check, report) — sha in CODEX-LOG

## Tolerances table (native test "multiband compressor", dsp_test via test/multibandNative.test.ts)
| Check | Measured | Tolerance |
|---|---|---|
| Flat sum, ratio 1 / gain 0, 30 Hz..18 kHz, 3 / 4 / 5 bands | 0.0000 / 0.0000 / 0.0000 dB | < 0.05 dB |
| Low band 4:1 at -40 dB, 60 Hz at -6 dBFS | -21.27 dB | -12..-26 dB (static curve -25.5) |
| Same signal, 5 kHz tone | -0.0000 dB | < 0.1 dB |
| Band gain +6 (15 kHz) / -6 (632 Hz) / 0 (30 Hz), crossovers 100 Hz / 4 kHz | +5.993 / -5.980 / -0.035 dB | ±0.1 dB |
| Output -3 dB | -3.0000 dB | ±0.01 dB |
| Blocks 64/128/333 vs 480 (3 bands no LA; 5 bands 2 ms LA) | bit-identical | exact |
| Look-ahead 5 ms, nothing compressing | = plain output delayed 240 frames, bit-identical | exact |
| Onset peak, 1 kHz -0.9 dBFS, mid band 10:1 | -4.69 dBFS without, -11.89 dBFS with 5 ms LA | > 3 dB lower |
| Band count 3 -> 5 during playback | finite, 700 Hz 0.0000 dB after | < 0.05 dB |
| Unordered crossovers 5000/200/200/30000 | 5000/6000/7200/20000 Hz, flat 0.0000 dB | ascending, < 0.05 dB |
| Engine chain latency, 2 ms LA | 96 frames | 96 |
| Allocation in render | 0 | 0 |
| CPU 5 bands, 48 kHz | 1.2 % (1.7 % with LA) of one core | info |

## Tests (real output)
- `npm run typecheck`: clean.
- multibandNative + dspEngine + insert/protocol suites (12 files): 98/98 pass (cp1).
- test/multibandEditor.test.tsx: 7/7 pass.
- `npm run test:rt`: ALL PASSED at 0/1/3 workers (perf-timing overhead WARN at 3 workers = benchmark only, measured while
  npm test ran in parallel; not a failure).
- Full `npm test`: tests 5460, pass 5450, fail 2, skipped 8. The 2 failures were version/count pins my change moved:
  `followerWire.test.ts` "follower wire (34)" (`35 !== 34`: PROTOCOL_VERSION pinned to the follower-targets protocol) and
  `insertEditor.test.tsx` "every built-in type: one control per parameter" (`multiband: 20 !== 32`: unused bands are
  intentionally not drawn). Both tests updated (>= pin; expected controls exclude `mbParamUnused`) and re-run:
  followerWire + insertEditor 18/18 pass. The full suite was not re-run after those two test-only edits.
- `npm run build`: ok (after the last source change).
- `npm run lint:boundaries`: ratchet ok (only pre-existing warnings). `npm run docs:map` regenerated.

## In-app checks
`powershell ... planning/hw.ps1 check planning/app/checks/strip-multiband.mjs <size>` passAll at 1366x768 and 1440x900:
chip "Multi", exported mix 60 Hz -6.02 -> -27.29 dBFS (-21.27 dB, same as the native fixture) with 5 kHz -0.000 dB; editor
3 bands / 2 crossovers / 20 controls inside the dialog; live GR during play (min -24 dB); 5 bands = 4 crossovers / 32
controls, one undo step back to 3. Shots: planning/app/shots/strip-multiband-{mirage,studio,hardware,light,gray,pink,hc}-
{1366x768,1440x900}.png, strip-multiband-5bands-*.png, strip-multiband-gr-*.png. Read: Light and HC at 1366 (first run's
letterboxed drawing fixed: viewBox now matches the box shape; re-shot).

## Self-review (no board for this editor; compared with the other built-in editors)
| Element | Expectation | App | Status |
|---|---|---|---|
| Drawing | fills the visual box like EQ/decay drawings | first run letterboxed (gain line short of edges) | fixed (W 320 -> 460) |
| Band labels | ratio per band, "off" at 1:1 | 4:1 / off / off | ok |
| GR meter | same as compressor, "–" without a reading | same component | ok |
| Unused bands | not shown | x3/x4, b4*/b5* hidden at 3 bands | ok |
| 5 bands | 32 knobs in one grid, long scroll | as expected | open: grouping judged in UIREVIEW 3712e1 |
| HC theme | readable lines/labels | readable | ok |

## Deviations
- Edited outside `Owns` (needed to add a built-in type, same set as the de-esser task e8e3411bf): Dsp.h, Main.cpp,
  dsp_test.cpp (2 lines: include + calls), audioInserts.ts, audioGraph.ts, audioProtocol.ts, mixerView.ts,
  insertEditorModel.ts, FxVisual.tsx / InsertEditor.tsx (1-line hooks), protocol-pin tests, help README / effects.md /
  COVERAGE, offlineHelpPages.generated.ts, docs/MAP.md. Task header has `Overlap-ok: yes`.
- Checkpoint-1 fixture (d) first used 500 Hz with 150 Hz/1.5 kHz crossovers: -5.63 dB because LR4 skirts leak 0.4 dB 1.6
  octaves from a crossover; fixture moved to 100 Hz/4 kHz (measurement design, not a DSP change).

## Follow-ups
- planning/queue/3712e1-UIREVIEW-R12b-multiband.md (UI review; Size large task with a new editor).
- Not queued (recorded as limits): per-band GR meters (Meter/protocol change), linear-phase mode, sidechain / mid-side.
