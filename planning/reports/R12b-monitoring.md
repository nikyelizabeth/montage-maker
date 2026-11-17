# R12b-monitoring — monitor section speaker map / trim / delay / bass management

Agent: claude-opus
Result: done (RT soak and one pre-existing finding go to follow-up 3713d1)

## What and why
The monitor section had Main/Alt with one trim per set, dim, mono check, mute, cue mixes and talkback, but every speaker set played Out 1/2 with no per-speaker control. This task adds a speaker stage at the device write:

- **Speaker map per set** (Main, Alt): which device output plays Left, Right and Sub (Out 1..16 in the UI, 0..63 on the wire). Alt can now be a real second pair on other outputs.
- **Per-speaker trim** (-24..+12 dB, ramped ~5 ms) and **distance delay** (0..20 ms; readout in metres at 343 m/s).
- **Bass management** (needs a Sub output): LR4 crossover 40..200 Hz (two cascaded RBJ Butterworth sections per branch, double state); Left/Right high-passed, low-passed L+R to the Sub. Without bass management the Sub is silent (stereo master has no LFE).
- **Originals preserved**: the stage sits after the mix, bounce/capture taps and monitor bus; nothing upstream changes. The default map is detected (`identity()`) and the engine keeps its original write loop, so the default output is bit-identical. Mono devices and round-trip measurements also keep the old write.
- **Downmix rules documented** in the help page: the surround master's fold to stereo (C and every side/rear/height speaker at -3 dB to its side, LFE dropped, not normalised) feeds the speakers; real multichannel speaker output is not available yet.

## Touched modules
- native: `native/audio-service/src/MonitorSpeakers.h` (new, header-only `mmmon::SpeakerStage`, audio-thread `process()`/`idle()`, control-thread `configure()`), `Main.cpp` (protocol 37, `monitorSpeakers` parse/allowed fields/apply, engine member, device-write integration), `test/monitor_mix_test.cpp` (`testSpeakerStage`).
- shared: `src/shared/monitorSpeakers.ts` (new model, patch cleaning, wire, Butterworth reference), `monitorProtocol.ts` (`monitorSpeakers` fields + validation), `audioProtocol.ts` (`PROTOCOL_VERSION` 37, `MONITOR_SPEAKERS_PROTOCOL`, requiredVersion).
- main: `src/main/audio/monitorControl.ts` (state `speakerMaps`, patch `speakerMap`, request of the selected set, skipped below protocol 37).
- renderer: `components/music/MonitorSpeakerSetup.tsx` (new), `MonitorPanel.tsx` (mounts it in the Speakers box), `store/musicMonitor.ts` (type), `styles.css` (4 rules, tokens only).
- docs: `docs/help/music/monitoring.md` (Speaker setup + Downmix rules + Limits), image `monitoring-speaker-setup.png`, `docs/help/COVERAGE.md` row, offline help regenerated, `docs/MAP.md` regenerated.
- Owns note: the task's Owns globs did not cover the protocol/control/store files and Main.cpp that any engine-applied monitor setting needs; I edited only the monitor parts of them (safest in-scope option: the alternative was an unwired, i.e. fake, feature).

No new automation command id; no project format change (window setting, not saved, like the rest of Monitoring). Patent: none known (standard bass management / delay alignment). No trademark names.

## Tests (real output)
- `npm run typecheck`: clean.
- Targeted: `test/monitorSpeakers.test.ts` (6 new) + monitorControl/monitorProtocol/monitorSection/musicMonitorPanel: 29/29 pass after one fix (my first ordering broke the existing "last request is talkback" assertion; moved the speakers request after monitorSection).
- Native: `npm run build:native` ok; `test/monitorMix.test.ts` (runs mm-monitor-mix-test.exe; now also requires the "speaker stage" line) pass; `test/native/monitorNative.test.ts` 3/3 pass (real service accepts a speaker map at protocol >= 37, refuses 2-entry outs, 25 ms delay, 500 Hz crossover, +19 dB trim).
- Native stage fixtures: default map exact; remap + -6 dB trim; 1 ms = 48-sample delay; Butterworth -3 dB at 80 Hz; 1 kHz stays on Left (Sub < 0.01), 25 Hz moves to Sub (Left < 0.1); L=R sine at 40/80/160 Hz: mains + Sub sum 2.0 ±0.02 (LR4 flat); missing Sub channel keeps Left full range; no allocation in `process`.
- `npm run test:rt`: ALL PASSED.
- Full `npm test`: tests 5564, pass 5556, fail 0, skipped 8.
- `npm run test:native`: tests 128, pass 126, fail 0, skipped 2.
- `npm run build`: ok.
- Harness `planning/app/checks/r12b-monitor-speakers.mjs` via hw.ps1: **PASS** (setup collapsed by default; default Out 1/Out 2/Not used; Bass management disabled without Sub; Sub = Out 3 + bass on reach main `speakerMaps.main`; "(custom)" summary; Alt keeps the default; 4 tooltips; no horizontal overflow at 1366x768, 1440x900 (386 px wide) and 150 %).

## Screenshots
`planning/app/shots/r12b-monitor-speakers-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png`, `r12b-monitor-speakers-default-mirage-1366x768.png`, `r12b-monitor-speakers-mirage-1440x900.png`, `r12b-monitor-speakers-mirage-1366x768@150.png`; help image `docs/help/music/images/monitoring-speaker-setup.png`.

## UI self-review
No mockup exists for the speaker setup; compared with the existing Monitoring panel shots (`mx2i-monitor-*`) and docs/spec/ux-guidelines.md.

| Point | Result |
|---|---|
| Shared components only (Select, Slider, Switch), tokens only | yes; no raw controls, 4 CSS rules with tokens |
| Placement | collapsed `<details>` at the end of the Speakers box, like Talkback; no explanation paragraphs (tooltips + help) |
| Labels | "Left/Right/Sub output", "trim", "delay", "Bass management", "Crossover"; readouts "0.0 dB", "0.0 ms (0.00 m)", "80 Hz" in the panel's mono readout style |
| States | Sub "Not used" disables Bass management with reason tooltip; trim/delay disabled for an unused speaker; Crossover only while bass management is on |
| Themes | Mirage, Light, HC read checked: contrast and alignment match the rest of the panel; other 4 themes shot |
| Sizes | no overflow at 1366x768, 1440x900, 150 % |
| Difference | rows are tall (output, trim, delay stacked) so the open setup is ~470 px high; acceptable because it is collapsed by default — minor, no task |

## Findings / decisions
- **Pre-existing (not caused here)**: Dim, Mute speakers and Mono check only scale monitored inputs and the AFL/PFL solo bus (`MonitorMix::secGain`), not song playback, although the help said "Dim lowers the speakers". Help Limits now say so truthfully; the fix (apply section gain/mono to the whole speaker signal in the speaker stage without double-applying to monitored inputs) is checkpoint 1 of follow-up 3713d1.
- RT soak of the staged path (QUIET, Scarlett) is checkpoint 2 of 3713d1. The default path is unchanged (identity bypass), so existing soaks still hold for default users.
- A delay change clears that speaker's delay line (short gap) instead of crossfading: a setup control, documented.
- Multichannel speaker output for a surround master (one output per speaker) stays future work (surround-panner.md already says "a real multichannel output ... come later").

## Follow-ups
- `planning/queue/3713d1-R12b-monitoring-soak.md` (combined: section gain on playback + QUIET RT soak).

## Manager: delete
- none
