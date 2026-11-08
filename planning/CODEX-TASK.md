## STATE (updated 2026-11-07 by claude)
Last commit: see git log (MU-7b cp2 count-in; before it 329f0743 cp1 TS graph format)
Done: MU-7b cp1 (native click source + TS graph format). cp2: count-in in recording. Native transport locate and click samples may reach -2^27 (kMaxCountIn, RtEngine.h; Main.cpp parse), TS MAX_COUNT_IN_SAMPLES (audioGraph.ts) used by audioProtocol.ts (locate, samplePosition/startPosition in transport and rec status) and audioRecording.ts windowProblem (negative playFrom allowed only with a punch-in). Proof: audioRecordingNative 15/15 (new count-in case: playFrom -4000, take timelinePos 0, count-in not recorded), mm-rt-test ALL PASSED, typecheck clean, metronomeTuner/recordingStartStop/punch/audioGraph pass. Not yet wired: renderer calls planRecording with countInBeats and feeds countInClicks into the graph (comes with cp4 UI).
cp3 (done, commit follows this STATE): native tuner tap (tunerTap on/off, tunerRead frames; lock-free 8192-frame ring of input channel 0 written by the callback only while on, never mixed into the output or stored; protocol v5 requests, MAX_TUNER_READ_FRAMES 4096) and src/main/audioTuner.ts (TunerTap start/stop/read: decode + detectPitch). Proof: test:native 68/68 incl. new tap test (bit exact, only frames since switch-on, ring wrap), audioTuner.test.ts 3/3 (A4 within 3 cents, E2 +20 cents, silence null), typecheck clean. Not yet wired: IPC/renderer polling of TunerTap (cp4 UI).
cp4a (done, commit follows): tuner IPC (audio:tuner:start/stop/read in src/main/audioIpc.ts, editor-only default delivery, musicStudio/test-hook gated via musicAudioService; preload window.api.audio.tuner) and TunerPanel.tsx mounted in Mixer after RecordInputs (off by default, stops on unmount, no monitoring). Proof: typecheck clean; windows/audioTuner/metronomeTuner tests 25/25; docs/MAP.md regenerated.
cp4b (done, commit follows): MetronomePanel in the Mixer (on/off, clicks per beat, accent, count-in 0/1/2/4/8, volume; store/musicMetronome.ts, view state only); clicks planned with planClicks over 10 min and sent as a third arg of audio:playback:sync (validateMetronomeGraph, sectionToGraph metronome param; renders never get them); startRecording syncs count-in clicks then sends playFrom=origin with punchIn=start; commands music.metronomeToggle (C) and music.tunerToggle (Ctrl+Alt+U) + command map/ux-guidelines/inventory rows; help page docs/help/music/metronome-tuner.md with real screenshot; harness check planning/app/checks/mu7b-metronome.mjs passed (panel, off by default, on after click, no sync error). Proof: typecheck clean; musicMetronomeStore 4/4; commands/shortcuts/menuItems/commandSearch 33/33; help 6/6; npm run build ok. Not harness-checked: audible clicks and a count-in take on real hardware (no tuner screenshot: panel hides without an input device).
cp5 (done): full suite run in chunks (all pass after fixing two stale tests), build ok, docs map regenerated, report written. Task DONE.
Next action: none (MU-7b done; deferred items in planning/reports/MU-7b.md).
Failing: none
Files in progress (uncommitted): none of mine (pre-existing dirty planning files and Testing/ left untouched)

# Task

Status: done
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
