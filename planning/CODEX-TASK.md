## STATE (updated 2026-11-06 by Claude)
Last commit: see git log (subject "1.6.7 MIDI: DAW-D3 cp1c2b ...")
c2b done: real MidiCaptureHost built lazily in index.ts (getMidiHost), enabled only when FLAGS.musicStudio; sources: audioPlaybackIpc `midiCaptureSources` (service status-only, engine.passId, transport playing/stopped, position, lastSyncedSection), audioIpc `currentRecordingProtection`/`selectedMidiInputs`, security `lockEpoch()` (lock+unlock counter), index.ts `midiProjectToken` (path hash on open, random on projectChanged). Remaining caveats: transport 'recording' not distinguished (playing counts); journal root = userData/midi-takes; no renderer UI calls midiCapture yet (cp2), so nothing is user-visible. Still no test of getMidiHost wiring itself (index.ts untestable); cover with a harness check in cp4.
c2 findings (for the next session): (1) AudioEngineSession (engine.passId) is private to audioPlaybackIpc.ts `session` (created lazily in playback()); expose a getter (e.g. `currentEngineSession()`) rather than a second instance. (2) Main already holds the synced MusicSection only transiently (audio:playback:sync -> liveSection); keep a main-side `lastSyncedSection` for plan/hasMidiTrack. (3) No per-track input routing exists in the model; saved selection is `midi-devices` app JSON `inputs: string[]`; c2a rule = exactly one armed MIDI/instrument track, all selected inputs feed it (src/main/midiCapturePlan.ts). (4) transport() 'stopped'|'playing'|'recording' must come from the audio:transportState events in audioPlaybackIpc; keyring lock epoch and projectToken/scope (protected key getter) still to be sourced in index.ts. (5) MidiJournalContext requires outputStartSample, which MidiStartPlan/host grant context does not set yet: check midiRecordingCapture before enabling.
Done (this session): cp1 split c2a: pure planner src/main/midiCapturePlan.ts (planMidiTake, sectionHasMidiTrack) + test/midiCapturePlan.test.ts 4/4, typecheck clean, MAP regenerated. Recording still disabled/hidden.
Done: cp1 split c1 (src/main/midiCaptureIpc.ts `midi:capture` strict-union channel, editor-only, preload `audio.midiCapture`, registered disabled in index.ts, test/midiCaptureIpc.test.ts 4/4, typecheck clean, MAP regenerated); cp3 (auto-lock/sign-out/quit wiring test); cp1 split a (AudioEngineSession.passId bumps on accepted transport + rebuild; src/main/projectGeneration.ts bumped in openProjectFile; test/midiPassAuthority.test.ts); cp1 split b (src/main/midiCaptureHost.ts, injected deps, flusher registered before start / unregistered after dispose; test/midiCaptureHost.test.ts 7/7). Known gap: main is not told about renderer "new project"/close, so generation only moves on open/openRecent; split c (IPC) must carry a project-switch signal that calls bumpProjectGeneration.
c3 done (2026-11-06 Claude): App.tsx store.onLoad listener now calls window.api.audio.midiCapture({action:'projectChanged'}) on every project load (new/open/close/restore); typecheck clean; no unit test (renderer wiring only).
d done (2026-11-06 Claude): src/main/midiTakePlacement.ts (pure planMidiTakePlacement -> one `batch` 'Record MIDI' command for the renderer's single edit; refuses stale generation/token, missing track, interrupted/locked/pass journals; scanUnplacedMidiJournals recovery list, never places/deletes) + test/midiTakePlacement.test.ts 4/4, typecheck clean, MAP regenerated. NOT yet wired: cp2 must add an IPC op returning the planned command on stop (host needs midiTracks/newClipId deps and the renderer applies it via musicCommand), and call the scan on project open.
e done (2026-11-06 Claude): video-only guard and lock-during-take tests already existed in test/midiCaptureHost.test.ts; added recoverMidiJournal complete assertion after lock flush (7/7 pass).
cp2a done (2026-11-06 Claude): host.placeLastTake(midiTracks) (once per take, journal kept) + IPC action 'place' returning {placement:{command,clips}} for the renderer's single edit(); typecheck clean; midiCaptureHost/Ipc/TakePlacement tests 16/16.
cp2b done (2026-11-06 Claude): music/TransportBar.tsx "Record MIDI" button (selected MIDI/instrument track -> arm, play, start; Stop/engine stop -> stop, disarm, place, musicCommand = one undo); typecheck clean; no renderer unit test, covered by cp4 harness.
cp3 verified done (2026-11-06 Claude): all gate tests already exist (midiLockAfterFlush 5/5 + midiRecordingCapture 18/18 pass); MAP regenerated.
Next action: cp4 (hw.ps1 harness: record+place+undo, lock with live take, quit, sign-out, stalled native; plaintext scans), then cp5 help page, cp6. Design: planning/reports/DAW-D3-cp1-design.md.
Failing: none
Files in progress (uncommitted): none (unrelated planning/app/checks edits pre-existed)

# Task

Status: ready
Id: DAW-D3-enable-midi-recording
Release: 1.6.7
Lane: A
Model: sonnet
Size: large
Owns: src/main (MIDI recording capture instantiation, lock flusher registration), src/renderer (record controls for MIDI/instrument tracks), test/, planning/app/checks, docs/help/music
Must-not-touch: release/runner scripts; the Option A lock contract (planning/roadmap/DECISION-2026-11-06-midi-lock-option-A.md) must not be weakened
Tests: npm run typecheck; npm test; npm run build; npm run build:native; npm run test:native; harness checks (lock with live take, quit, sign-out, stalled native process) via planning/hw.ps1; protected plaintext scans
Depends: GATE-MIDI-lock-durability (done, 815f64d)

Owner decision (2026-11-06 17:05): once the Option A gate is validated, enable MIDI recording in protected profiles through the normal release gates. The gate is done (815f64d) but MIDI recording is still hidden: no production MidiRecordingCapture is instantiated (see planning/reports/GATE-MIDI-lock-durability.md "Deferred risks / next").
Checkpoints (commit each, update STATE):
1. Instantiate the production MidiRecordingCapture where recording starts (main-owned armed route/tempo/native pass authority per DAW-D3 originals in planning/roadmap/tasks/DAW-D3*-original.md); call `registerMidiFlusher(capture.lockFlusher())` and unregister on dispose.
2. Record controls for MIDI/instrument tracks (arm, record, overdub/punch/loop as already implemented in the model), one undo per take, recovery after crash via the existing journal.
3. Missing gate tests from the report: auto-lock path calls lockAfterFlush; second call shares the deadline; shutDown twice / signOut then shutDown; per-phase real-capture tests via lockFlusher().
4. Harness checks (planning/hw.ps1 check ...): record a live MIDI take then intentional lock (take saved encrypted, within 250 ms or marked interrupted), quit during a take, Windows sign-out simulation, stalled native process (fail closed). Plaintext scans of TEMP/profile after each. Video-only projects still start zero audio services.
5. Help page (docs/help/music/recording.md: MIDI recording, protected profiles, intentional lock vs crash) with real harness screenshots (npm run help:shot).
6. Full npm test, build, native build + tests, qa-engineer review. Commit `1.6.7 MIDI: enable MIDI recording ... (<agent>)`, report, Status: done.
If something cannot be made safe within 1.6.7, do NOT expose it: keep it hidden, add a row to planning/roadmap/DEFERRED-FEATURES.md, and finish with Result: partial (never silently drop it).
