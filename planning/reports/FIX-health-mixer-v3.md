# FIX-health-mixer-v3
Agent: Claude
Result: done

## What
Behaviour-preserving refactors so `npm run health:check` passes again (7 new serious regressions from QA-mixer-v3). Pure extraction; no behaviour, command, or clip waveform/thumbnail change; no baseline update.

| Regression | Fix |
|---|---|
| Cycle midiFx/mixerSnapshotModel/model/noteTransforms | `MusicSend`/`MusicOutput` now defined in `mixerSnapshotModel.ts` and re-exported by `model.ts`; `noteTransforms.transformMidiCommand` returns a structural `TransformMidiCommand` (assignable to `MusicCommand`), so neither imports `model.ts` |
| `buildInstrumentScore` 63 | helpers `selectWireTracks`, `planExpressionTracks`, `pushExpressionEvents`, `pushPlainNotes`, `pushClipEvents` (same order and refusals) |
| `rackProblem` 50 | `layerProblem`, `macroTargetProblem`, `macrosProblem` (same checks, same order, same messages) |
| `playbackSync` 44 | `syncFaderOnly`, `syncRackOnly`, `afterFullSync` |
| `Mixer` 74, `TrackStrip` 45 | hooks `useMixerHeldCommands`, `useConsoleState`, `useArmedCount`, `useStripFilter`, `useBoardFit`, `useFaderGestures`, `useStripPanTrim`; components `MixerViewBar`, `StripFilterButtons`, `MixerViewMenu`, `MixerHiddenAndSpill`, `MixerAddRow`, `MixerDialogs`, `StripSlotsHost`, `StripInsertsArea`, `StripToggles`, `StripMenuBody`; `lockTitle()` |
| `LiveWorkspace` 40 | `LivePreview` component, `useAutoSwitch` hook |

Touched: src/shared/music/{model,mixerSnapshotModel,noteTransforms,instrumentScore,rack}.ts, src/main/audioPlaybackIpc.ts, src/renderer/src/components/music/Mixer.tsx, src/renderer/src/components/live/LiveWorkspace.tsx, docs/MAP.md (regenerated with `npm run docs:map`; it was stale).

## Evidence
- `npm run typecheck`: clean.
- `npm run health:check`: `Health check OK: no new serious regression` (10 cycles vs baseline 11, 49 high-complexity vs 50).
- Targeted tests (instrumentScore, expression-maps-live, mixerSnapshot, noteTransforms): 27/27 pass.
- Full `npm test`: tests 7577, pass 7565, fail 0, skipped 12 (same counts as QA-mixer-v3).
- QA-mixer-v3 health step re-run = the `health:check` above (passes).
- In-app harness: harness paused (NO-APP-HARNESS); pure extraction, covered by component/UI tests in the full run.

## Notes
- Working tree already had unrelated uncommitted changes (docs/HEALTH.md, nodeEdit.ts, styles.css, planning/*); not committed here.
- Follow-up: none.
