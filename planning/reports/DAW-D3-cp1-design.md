# DAW-D3 cp1 design: main-owned MidiCaptureHost (senior-engineer review, 2026-11-06)
Agent: Claude. Reviewer read only midiRecordingCapture.ts, midiLockFlush.ts, midiRecordingStore.ts; claims about missing generation/passId sources are UNVERIFIED and must be checked in code first.

Verdict: proceed with changes.

## Design
- `src/main/midiCaptureHost.ts`: factory with injected deps (audio service getter, profile, project, transport, now, journalRoot); no Electron imports.
- Renderer sends only intents + track ids. Host resolves routes, tempo, token, projectGeneration, sampleRate, projectStartSample, punchWindow in main, deep-clones into `grant.context`. `open()` calls `MidiRecordingJournal.create(root, newId, scope, ctx)`; scope key is a lazy getter (never copied).
- `grant.current()` pure sync: profile unlocked and same vault/lock epoch since start; project generation+token unchanged; routes still armed; same transport passId and still playing/recording; protection unchanged; host not disposed. Loop/locate bumps passId so the take fails closed (single-pass only).
- One MidiRecordingCapture per take. Create, `registerMidiFlusher(capture.lockFlusher())` BEFORE `capture.start()` (first midiInputCapture request), unregister in `finally` after `dispose()`. Refuse a second concurrent take (single slot; consider making registerMidiFlusher refuse a second registration).
- IPC: one channel `midi:capture`, strict union `{op:'arm'|'disarm',trackIds[<=32]}|{op:'start'}|{op:'stop'}|{op:'state'}`, unknown keys rejected, same sender check as `audio:transport`, returns only generic MidiCaptureState. No channel accepts root/key/context/grant.
- Take to project: host never writes project state. On `finished`: recoverMidiJournal then existing placement function, stale generation rejected, one `edit()` entry (one undo). Journal kept until a saved project contains the take. Open-time scan for unplaced complete journals matching the project token: recovery list, no auto-placement, locked => `locked:true` only.
- Video-only: arm/start check the project has a music/MIDI track before touching the audio service; use status-only getter, refuse unless already `ready`; test that spies service start.

## Blockers to verify/resolve first
1. Authoritative projectGeneration/token source in main (add counter in open/close/save if absent).
2. Main-side transport pass id (audioPlaybackIpc.ts ~373).
3. Test that no IPC handler/preload type references MidiCaptureGrant.
4. Single flusher slot behaviour.
5. Capture vault epoch at start.

## Commit split
a. pass-authority + generation source (tests); b. host (grant, current(), flusher lifetime; fake-service tests); c. IPC + preload + validation tests; d. placement as one edit() + open-time recovery scan; e. video-only guard + lock-during-take integration test. Then cp2 UI, cp4 hw checks, cp5 help, cp6 full suite + qa-engineer.
