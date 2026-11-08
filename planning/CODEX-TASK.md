## STATE (updated 2026-11-07 by claude)
Last commit: 1ec9e132 MU-7b cp1 native click source (+ following commit: TS graph format)
Done: MU-7b cp1: native (clicks + clickGain in RtEngine.h Graph/GraphSpec, parseGraph in Main.cpp, testMetronomeClicks; mm-rt-test ALL PASSED) and TS graph format (audioGraph.ts GraphDescription.clicks [[sample, 0|1|2]], clickGain, MusicSectionInput.clicks; 8 tests pass in test/metronomeTuner.test.ts, typecheck clean). Own output device/bus routing and main-side feeding of planClicks into the playback graph come with cp4 (clicks currently mix before master).
Next action: cp2 count-in in src/main/audioRecording.ts (lift the "Count-in is not available yet" refusal, planRecording origin).
Failing: none
Files in progress (uncommitted): none of mine (pre-existing dirty planning files and Testing/ left untouched)

# Task

Status: ready
Model: sonnet
Id: MU-7b
Release: 1.6.8 DAW MIDI and instruments
Lane: A
Size: large
Depends: MU-7
Owns: native/audio-service/src (click source/tuner tap), src/main/audio*.ts, src/shared/audioProtocol.ts, src/shared/music/metronome.ts, src/shared/music/tuner.ts, src/renderer/src (Tuner/Metronome panels), test/, docs/help
Must-not-touch: stable 1.2.0 paths, release scripts, queue/PAUSE

## Goal
Expose the MU-7 pure logic (src/shared/music/metronome.ts planClicks/countInClicks, tuner.ts detectPitch; 7 tests in test/metronomeTuner.test.ts) as a working tuner and metronome. Remaining MU-7 acceptance: real input chromatic tuner, metronome with count-in, accent, subdivision, own output routing, follows tempo changes, recording timing via D3/CARRY-1, feedback-safe monitoring off by default.

## Checkpoints
1. Native click source: audio service renders the click list (integer timeline samples from planClicks, three levels) on the RT path with no allocation/IPC/lock in the callback; chosen output device/bus. Done when a native test (test:native) shows click samples at the planned positions across a tempo change and the callback stays within budget.
2. Count-in in recording: lift the "Count-in is not available yet" refusal in src/main/audioRecording.ts using planRecording origin (negative allowed per RecEngine). Done when a native recording test proves take starts exactly at playFrom and count-in is not recorded.
3. Tuner tap: input level/pitch block delivered from the service to main (analysis side, not persisted), detectPitch on it; monitoring OFF by default (no feedback). Done when a native/harness test with a generated tone input shows the cents reading within tolerance and no output monitoring.
4. UI: Tuner and Metronome panels via shared components/registries (Ctrl K entries, shortcuts), `musicStudio` gate, busy/unavailable states, taskbar-safe. Done when a harness check (1-2) with screenshots shows both working; help page + screenshots; feature inventory row.
5. Close: full npm test + build, HANDOFF/CHECKLIST, report.

## Manager decisions (already made)
- Pure planning stays in src/shared/music (timebase-only positions); native only receives integer samples.
- Subdivision 1-8, per-beat accent strong/normal/off cyclic over the bar; count-in first click is the accent.
- Tuner is YIN, 50-1600 Hz default, 440 Hz reference (configurable); null for silence/noise.
- Monitoring is off by default; the tuner never writes input to disk.
- Private Browsing wording; video-only projects never start the audio service.
