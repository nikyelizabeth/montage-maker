# R12b-EP2-modulation — universal modulation (EP-2)

Agent: claude-opus
Result: partial (checkpoints 1–3 done; the audio follower in the engine, plugin parameter picking and an arrangement overlay are in follow-up 3712da)

## Journey status
Music Studio mixing: a creator can open Mixer › Modulation… (or Ctrl K "Modulation…"), add an LFO, envelope, step sequence or MIDI source, and assign it to a track's volume or pan, the master volume, built-in effect parameters, or effect and plugin dry/wet. Playback and export then follow it. Measured in the real app: square LFO 1 Hz at 10 % depth on Left's volume gives exactly **+8.400 / −8.400 dB** in the exported mix, with Right unchanged (0.000 dB). Switching the modulator off exports the baseline again (0.000 dB difference). One Ctrl Z undoes a whole depth drag. Earlier journey stages are unchanged: the full suite is green.

## What / why
- **Design (decided in-task, inside the existing architecture, no new process/IPC/engine path):** every source that is a function of project time and project data (LFO, envelope, step, MIDI-from-clips) is **folded into ordinary automation lanes on the control plane** (`applyModulation`). This follows the same pattern as `applyVcas` and runs after it, at `playbackSync` and `audio:render:start`. Results:
  - the RT thread gets no new work, lock, allocation or IPC (the CURRENT-RULES RT rule);
  - live playback and export play identical values;
  - modulation works on any lane kind the engine already plays, including hosted plugin parameters.
- **Combine rule** (one rule for every parameter, in the normalised 0..1 range): `clamp(lo, hi, centre + Σ depth·response(out))`.
  - `centre` is the automation lane if there is one, else the parameter's own value (fader 0 dB, track pan, insert value or mix, plugin slot mix), else the assignment's `base`.
  - Several modulators on one parameter add. Switching modulation off gives the automation back exactly; there is a test for this.
- **Exactness:**
  - Lanes are sampled on a grid sized by LFO rate (32 points per cycle, or 128 for held lanes), with both sides of every jump pinned. They are exact at every breakpoint against `snapshotValueAt` (the engine's evaluator).
  - Log-scaled and choice built-in parameters are written as hold points, so the snapshot does not re-tessellate them and they stay inside the cap.
  - Budget: 16384 points per lane and 131072 for all modulation (half the engine total). Long songs coarsen the grid. If a target still cannot fit, it is skipped with a notice.
- **Audio follower:** stored and validated, but **not played**. It needs the signal in the engine. The UI does not offer it, and a saved one shows the reason. Owner rule: never fake a feature.

## Touched modules
- `src/shared/music/modulationModel.ts` (new): shape, caps and validation.
- `src/shared/music/modulation.ts` (new): sources, combine rule, `applyModulation`, report, target options, commands.
- `src/shared/music/model.ts`: `setModulation` op, label, runner.
- `src/shared/music/musicModelComplexityHelpers.ts`: `modulation` family.
- `src/main/audioPlaybackIpc.ts`: two one-line folds, after `applyVcas`.
- `src/renderer/src/components/music/modulationPanel.tsx` and `modulation.css` (new).
- `Mixer.tsx`: Add row button, command, dialog.
- `src/shared/commands.ts`, `commandOrganisation.ts`, `automation/commandMeta.ts`: the command is HELD from the automation API.
- Test fixtures, command map doc, help files, MAP.
- **Deviation from Owns:** the one-line wiring in `model.ts`, `musicModelComplexityHelpers.ts`, `audioPlaybackIpc.ts`, `Mixer.tsx`, the command registry files and fixtures is outside the task's `modulat*` globs. The feature cannot reach the app without them. The VCA task wired these files the same way.

## Commits
- 93fcfc136 cp1: model, combine rule, fold, commands
- fdc27efca cp2: plugin and built-in targets through the main→engine path
- 04ba1c8be cp3a: Modulation dialog and `music.modulation`
- (this commit) cp3b: harness, shots, help, plugin mix centre from the slot, slider alignment, report

## Tests (real output)
- `test/modulation.test.ts`: 17/17. Covers validation, waves and response curves, the combine rule with and without a lane, the off case, several modulators adding with clamping, breakpoint exactness, jumps exact on both sides, tempo-synced LFO across a tempo change, envelope ADSR with retrigger, MIDI velocity/CC and the note-triggered envelope, built-in targets (hold + engine units), plugin targets, follower not played, on top of VCA lanes, the long-song caps, the target picker, commands and undo labels, and save/load.
- `test/modulationEngine.test.ts`: 3/3. Path: saved JSON → readMusic → applyVcas → applyModulation → sectionAutomationWire → 64 KiB parts → protocol part check → AutomationStager. Covers plugin parameter and dry/wet on the slot position, EQ gain steps exact in dB, the log frequency staircase, and the insert mix envelope.
- Registry suites (shortcutSnapshot, uiReachability, studioNav, commands, automationAllowList): 48/48.
- musicModel + complexityHelpers + vca + vcaMacros + automationSnapshot: all pass.
- Full `npm test`: **5394 tests, 5386 pass, 0 fail, 8 skipped**.
- `npm run build`: ok. `npm run typecheck`: clean.
- `npm run lint:boundaries`: no new cycle; UI layers ratchet ok. `npm run docs:map`: regenerated.
- `test:native` was not run: native/ is unchanged (no RT path change).

## In-app check
`planning/app/checks/mixer-modulation.mjs`, run through hw.ps1 in desktop mode with the null clock: **passAll at 1366x768 and at 1440x900** (13/13 checks each).
- Export: base L −15.052 dB → modulated high −6.652 dB / low −23.452 dB (+8.400 / −8.400). R −15.0517 dB both times. Off = base.
- Shots: `planning/app/shots/mixer-modulation-{mirage,studio,hardware,light,gray,pink,hc}-{1366x768,1440x900}.png` and `mixer-modulation-empty-mirage-*.png`.
- Read by me: mirage 1366, light 1366, hc 1366, pink 1440. Help image: `docs/help/music/images/modulation.png` (light 1440).

## Self-review (no board exists for this dialog; checked against ux-guidelines and the shared components)
| element | expected | app | status |
| --- | --- | --- | --- |
| Dialog shell | shared Dialog, title, × close, Esc | yes | ok |
| Add row | Type select + primary Add | yes | ok |
| Card header | name, kind badge, On, Bipolar, Remove | yes, one row | ok |
| LFO fields alignment | fields in one row line up | Speed slider sat mid-row next to the labelled selects | fixed (sliders bottom-aligned; 1440 pink shot) |
| Target row | name, Depth, Response, Remove | yes; depth readout sits apart from the bar (shared Slider layout) | accepted (shared component) |
| Themes | readable in 7 themes | mirage/light/hc/pink read ok | ok |
| Empty state | short line, no long help text | one short line | ok |

## Not done (→ queue/3712da-R12b-EP2-modulation-finish.md)
- The audio follower in the engine (RT-safe, rt_test fixtures, test:rt).
- Picking plugin parameters by name (the model and engine path already work; tested).
- A read-only overlay of the modulated curve on the automation lane.
- UI review: queue/3712d1-UIREVIEW-R12b-EP2-modulation.md.

## Limits stated in help
The follower does not play yet; plugin parameters can't be picked yet; modulation ends at song end + 2 s; long, fast modulation is coarsened to fit the point budget; log-scaled built-in parameters move in small steps; the automation API does not expose modulation yet.
