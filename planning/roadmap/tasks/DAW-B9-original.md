# Task

Status: blocked
Model: haiku
Id: DAW-B9-music-studio-workspace

## Goal
The Music Studio workspace preset with real panels: Arrangement (track headers + clip lanes + musical/time ruler), Transport bar, and Mixer-lite (per-track fader, pan, mute, solo, meter, master), built from the SH3 primitives and wired to the engine and model. Dockable, detachable and restored through the existing docking registry; no second window framework.

## Scope
- Register panels in the UI13 docking registry: `arrangement`, `transport`, `mixerLite` (ids reserved for later: piano roll, plugin browser). Preset `builtin-music-studio` (in `src/shared/workspacePreset.ts`) now lists them; layouts saved per workspace per profile (SH2/UI13), detached windows keep working across monitors and a missing-monitor restore (existing window recovery).
- Arrangement: SH3 track header (name, colour, mute, solo; record-arm shown disabled with "recording arrives in 1.6.6" tooltip, or hidden - no fake arm), ruler with bars/beats and seconds toggle, clip lanes with virtualization, playhead from service events, loop range drag, click-to-locate, move/trim of clips with snap to a grid (bar, beat, 1/8, 1/16, off) using task 3250, zoom and scroll (independent from the video timeline), selection (single and multi), delete, undo/redo through ops (scope music).
- Transport: play/pause/stop, go to start, loop toggle, position readouts in bars.beats.ticks, time and (when a video exists) frames (display only; the full sync is 1.6.9), tempo and time signature fields editing the tempo map (one event at the playhead; a tempo-map editor is later), engine state/CPU/xrun indicator, device name opening setup.
- Mixer-lite: SH3 channel strips for each audio track + master with dB fader (`faderToDb`), pan, mute/solo, peak meters from service events with peak-hold, clip indicator; faders are undoable on release, not per-event.
- Inspector: register `audioTrack`, `audioClip`, `musicProject` selection kinds with the UI7a registry (name, colour, gain, pan, start, length, fades, anchor mode, tempo/time signature, sample rate read-only); advanced options collapsible and searchable; no giant form.
- Keyboard: Space play/pause when focus is not in a text field; shortcut scope "music" so video trim/text-field shortcuts do not collide; shortcuts listed in the existing shortcut editor (`shortcuts.ts`).
- Responsive: works at 1280x720 with overflow, 100/150/200% DPI, light/dark, accents; keyboard-focusable; labels for screen readers.
- Header: music workspace entry and the compact engine/transport indicator are available from every workspace when music exists (placeholder for the recording indicator that 1.6.6 will fill).
- Switching workspaces while the transport plays keeps playing (service-held state) unless the user stops it; the lifecycle rules (no plugin unload, no export disturbance) are asserted by tests.

## Acceptance criteria (copied from the addendum)
- "Multi-track arrangement ... Musical ruler (bars/beats/ticks), seconds/samples/timecode ruler, adjustable grid, snapping, multiple selection modes, regions, markers, memory locations, loop ranges ..." (1.6.5 subset: bars/beats/time ruler, grid, snap, single/multi selection, loop range, markers via model; the rest `planned`.)
- "Clips with drag, trim ... and robust undo/redo" (drag, trim, gain, fades now; split/slip/stretch/consolidate/bounce in 1.6.6).
- "When a project is MUSIC ONLY, default to tracks, arrangement, transport, tempo/time signature, audio/MIDI inputs, mixer and instrument/sample browser. Make the video canvas absent or collapsible." (Inputs, MIDI and instrument browser are `planned`; absent, not faked.)
- "Native MIDI editor, Mixer, Audio Editor and Plugin Browser should dock/undock/restore as expected and cooperate with multiple monitors, intelligent placement, display changes."
- "Reuse the new contextual Inspector/Properties design ... Avoid a single extremely long scrolling form."
- "Do not incorrectly force a video timeline's frame-based model onto a DAW's sample-accurate and musical timing model." / "Prevent keyboard collisions between Piano Roll, video trims, text input, and global commands."
- "Run usability checks at common window sizes, maximized and across multiple monitors: Music-only users should see an authentic DAW."
- Owner principle: workspace switching never discards work; per-workspace layouts; independent zoom/snap/undo scope/selection per timeline; active transport source is clear.

## Tests
- Pure view models (`src/shared/music/arrangementView.ts`, `mixerView.ts`): hit-testing, snapping, selection, zoom math; preset registry contents; shortcut scope routing; Inspector registry entries.
- `test/musicWorkspace.test.ts`: ops from the UI layer produce model changes and undo order; switch Video->Music->Video during play leaves project JSON identical and the transport playing; layout save/restore with a detached window and missing-monitor fallback (existing helpers).
- Video-only: workspace preset list, menus, and startup for a video project are unchanged with the flag off (snapshot tests).

## In-app checks
Dev override, `planning/app/shots/165-b9-*.png` at 1280x720, 1920x1080, DPR 1.5, docked and with the Mixer detached: arrangement with 2 tracks and clips, play (playhead moves, meters move), fader drag, solo, snap, loop, keyboard Space, switch to Video and back. Look at the screenshots.

## Security notes
UI shows only the current project's data; nothing from locked/hidden/decoy; no media paths in tooltips for protected media.

## Rules (every 1.6.5 task)
Full text in `planning/queue/3210-DAW-B0-engine-adr.md`; read it. In short: addendum + workspace principle as acceptance; no mocks; flag off until 3295; video-only unchanged; reuse existing systems; commit `DAW 1.6.5: DAW-B9 Music Studio workspace`, update matrix rows; never touch master, tags, stable data; write `planning/REPORT.md`.

Commit rule (planner 17:08): when the task is done, commit your work on develop with a message in the style of git log ("<release> <area>: <Id> ..."), after the relevant tests pass. Never leave finished work uncommitted.
