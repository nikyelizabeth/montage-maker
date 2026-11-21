# UI-builtin-fx-editors-dynamics-time
Agent: claude-opus

## Re-promotion 2026-11-21 (claude-opus) — Result: done
- The runner promoted this task again. cp1-cp3 landed in 88eb4e770; cp4 was finished by the follow-up 3499uib (da5cb6ab8 harness shots in 7 themes x 2 sizes + keyboard walk, 5d1f4c4a9 help + tutorial step, 90ed03c8a DAW-FEATURE-MATRIX row E + full npm test 4703 pass 0 fail). The review UIREVIEW-UI-builtin-fx-editors-dynamics-time ran (5763c9359, FAIL: 0 high, 5 medium); its fix task planning/queue/3589i1a and last review 3589i1b are already queued, so no new follow-up is written. Closed without code changes; nothing redone or reverted (HEAD a904d7a10).
- Re-check on current develop: `node --import ./test/ts-hooks.mjs --test test/dynamicsCurve.test.ts` -> tests 5, pass 5, fail 0; `test/insertEditor.test.tsx` -> tests 16, pass 16, fail 0.
- Agent: claude-opus. Result: done.

## Original report (2026-11-12)
Result: partial (cp1-cp3 done; cp4 moved to planning/queue/3499uib-UI-builtin-fx-editors-dynamics-time-cp4.md, waits for MX5c + UI-builtin-fx-editors-cp3)

## Journey status
No change for users yet: InsertStrip (the editors' host) is still not mounted on the mixer strip (MX5c-strip-insert-send-slots-ui is queued; the parent editors task's cp3 waits on it in queue-hold). No passing journey stage regressed.

## Dependencies
UI-builtin-fx-editors is partial (cp1 generic editor + cp2 EQ curve done; mount = its cp3, waiting on MX5c). The three NATIVE dependencies are done (log 281/282/285). Codex decision: the generic editor this task builds on exists, so cp1-cp3 were built and tested now instead of a third "waiting"; only the visual/help step needs the mount.

## What / why (commit 88eb4e77)
- `src/shared/music/dynamicsCurve.ts` (new, pure): compressor (soft knee), gate (ratio below threshold, floored at range), limiter (input gain then ceiling) static curves = the gain computer in native Dsp.h (Fx::comp/gate/limit) without attack/release; `transferCurve`, `noteMs` (note value at a BPM), `reverbEnvelope` (pre-delay then 60 dB over RT60; none below 0.2 s where the tail follows Size).
- `fx/FxVisual.tsx` (new): transfer curve (unity diagonal, threshold/ceiling line; limiter label dBFS or dBTP by peak mode) + GR meter. The engine computes `Meter.grDb` but no status message carries it to the renderer and native/ is out of scope, so the meter shows an honest empty state ("–", "No live gain-reduction reading"); with a value it is a `<meter>` 0..24 dB. Synced readout for delay ("1/8 = 250 ms at 120 BPM"), chorus/flanger ("1 cycle per 1/1 = 2.00 s at 120 BPM"), no tempo -> "Time/Rate is used". Reverb decay envelope drawing.
- `insertEditorModel.choiceKind` + `InsertEditor` (shared fix): Off/On and Off/Tempo pairs are Switches (sync, auto gain, invert L/R, mono, swap, DC filter), up to four named options a SegmentedControl (saturation mode, oversampling, limiter peak mode, compressor detector, key input, chorus voices), longer lists stay Select (EQ shapes/slopes unchanged, note values 1/1..1/32 x straight/dotted/triplet, gate look-ahead). Key high-pass, look-ahead, ceiling, drive, width, rate/depth were already knobs/lists in the generic editor.
- `fx/insertLanes.bpmAtPlayhead()`: tempo event in force at the playhead (ramp = its start BPM, named in the readout).
- `InsertStrip.tsx`: 3 lines, docks `FxVisual` for every non-EQ insert (Codex decision: InsertStrip.tsx is not in Owns by name but is the editors' host; the parent task edited it the same way).
- `insertStrip.css`: tokens only (fx-dyn, fx-gr, fx-decay, fx-readout, wide segmented cells).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/dynamicsCurve.test.ts test/insertEditor.test.tsx test/eqCurve.test.ts`: tests 18, pass 18, fail 0. dynamicsCurve includes the native dsp_test fixture (4:1 hard knee, 6 dB over -> GR 4.5 dB) and hand-computed Dsp.h values within 0.1 dB; 250.000 / 333.333 ms echoes match the native tempo-sync tests.
- `npm run typecheck`: clean.
- `npm test`: tests 4650, pass 4644, fail 0, skipped 6 (test/j2kProbe.scratch.test.ts is an untracked file not from this task; not committed).
- `npm run build`: ok. `npm run docs:map`: regenerated (2034 files).

## In-app checks
None: the strip is not mounted anywhere, so there is no screen to shoot. Self-check table vs MixerV2.png styling moves to cp4 with the shots.

## Not done (in 3499uib)
- cp4: harness shots in 7 themes x 2 sizes + keyboard walk, help page + tutorial step "Glue a drum bus and limit the master", DAW-FEATURE-MATRIX row E.

## Follow-ups / proposals
- Proposed lane A native task: carry `Meter.grDb` per insert in the audio-service status (native + main + preload, rate-limited like the meters) so the GR meter shows live values. Not queued here (native, needs its own design); recorded in 3499uib's Manager decisions.

## Deviations
- InsertStrip.tsx edited (host, 3 lines). Original task text saved to planning/roadmap/tasks/UI-builtin-fx-editors-dynamics-time-original.md.

Commits: 88eb4e77 (cp1-cp3), report commit.
