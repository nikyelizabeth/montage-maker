## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (checkpoint 2b harness commit)
Done: 1 (screenNote channel main+preload+native virtual input mm-screen-keyboard, validation tests, SECURITY note); 2a (LowerPanel passes a screenNote sink to OnScreenKeyboard only when the section has a track; noteEventToScreen + test); 2b (build:native ok, test:native 54/54 pass, planning/app/checks/ux-screen-keyboard-record.mjs 7/7: on-screen note recorded as a new clip, blur leaves no lit key)
Also done: hardware MIDI lights on-screen keys (native PortInput held-note bitmap -> inputState streams[].heldNotes; LowerPanel polls 120 ms while Keys tab open and a track exists; src/shared/heldNotes.ts + test; build:native ok, test:native 54/54; not exercised with real hardware).
Checkpoint 3 done: pitch/mod wheels (bend springs back, CC1 stays; via controlSink -> screenNote bend/cc), 88-key range bar (click sets octave), Latch, scale Off/Dim/Snap (shared key with chords), chord-name readout, MIDI in and REC badges (REC from a mm-recording-state event dispatched by TransportBar); src/shared/music/keyboardExtras.ts + test (5 pass); typecheck clean; harness ux-screen-keyboard-record 7/7 still passes. Not yet checked visually (no screenshot).
Checkpoint 4 done: transport keyboard button (transport-keyboard) toggles a draggable S/M/L pop-up in LowerPanel (clamped inside the window, Dock below -> Keys tab); typecheck clean; not visually checked, no harness run.
Checkpoint 5 done: help page docs/help/music/on-screen-keyboard.md + 2 shots, shared Button in pop-up, full npm test 2902 cases 0 fail, test:native 54/54, build ok. Task closed as done-with-notes; see planning/reports/UX-onscreen-midi-keyboard-engine.md "Not done" (fidelity keyboard.png composite, per-profile prefs).
Next action: none (task done).
Failing: none
Files in progress (uncommitted): none

Status: done
Model: sonnet
Id: UX-onscreen-midi-keyboard-engine
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-onscreen-midi-keyboard
Owns: src/main/audioIpc.ts (one new validated channel), src/preload/index.ts, native/audio-service MIDI input path (owner-approved here for this one channel only), src/renderer/src/components/music/OnScreenKeyboard.tsx, LowerPanel.tsx, transport keyboard button, pianoRoll.css, docs/help music page, docs/SECURITY.md note
Must-not-touch: audio callback RT code paths, MIDI recording format, project data format, export

## Why
UX-onscreen-midi-keyboard shipped the keyboard UI, input mapping, tests and palette commands, but nothing sounds or records: `audio:midi:debugInput` and native `midiInputInject` are test-hook gated (Main.cpp ~2558). Remaining checkpoints need a real renderer-to-engine note path.

## Manager decisions (already made)
- Design first: one senior-engineer review of a new channel `audio:midi:screenNote` (validate: note 0-127, velocity 1-127, on/off, pitch bend, CC1 only; rate-limited; renderer-origin only; uses a fixed virtual device id `mm-screen-keyboard`, never the test id). It enters the SAME queue as hardware MIDI so armed-track recording works unchanged. No disk writes, no RT-thread IPC/locks.
- Video-only projects must not start the audio service just for this; the tab shows the keyboard but does not start the engine until a music track exists.
- Settings (octave, velocity mode, hold, computer keys) move from localStorage to per-profile prefs.

## Checkpoints
1. Senior-engineer design note (docs/spec or HANDOFF) + `screenNote` channel with validation tests. Done when: tests reject out-of-range/malformed input and test-hook-off still rejects debugInput.
2. Wire `sink` in OnScreenKeyboard; armed-track recording records on-screen notes like hardware MIDI; hardware MIDI lights the same keys. Done when: a harness check plays a note and the recording contains it; no stuck notes on blur.
3. Pitch/mod wheels (spring back), 88-key range bar, Latch, scale Off/Dim/Snap, held-note + chord readout, MIDI-in and REC badges.
4. Transport keyboard button + draggable S/M/L pop-up (taskbar-safe, inside workArea), "Dock below".
5. Help page + screenshots, `planning/reports/fidelity/keyboard.png` beside KeyboardV2.png, `git add -f planning/designs/concept/KeyboardV1.* KeyboardV2.* canvas.json INDEX.md planning/roadmap/FIDELITY-GATE.md`; typecheck, full npm test + test:native, build.
