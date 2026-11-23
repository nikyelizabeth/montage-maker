# LP-soundboard-padsd
Agent: claude
Result: done (replay save and mixer duck apply are honest no-ops in Live; see Deferred)

## What
- `soundboardRuntime.ts`: `createMediaElementFacade` (AudioPathFacade over media elements: browser media pipeline, off the RT audio thread, never starts the audio service) and `bindSoundboardSession` (session sinks plus duck apply that returns false without a mixer).
- `LiveWorkspace.tsx`: builds the pad player (`createFacadePlayer(createMediaElementFacade(Audio, mediaUrl))`), passes `player` and `profileId="main"` to SoundboardPanel, and maps the marker effect to `liveService.marker(...)` (user-initiated).
- MIDI: `src/main/liveSoundboardMidi.ts` (new, Electron-free) adds the `liveSoundboard:midi:subscribe` IPC. It forwards usable note/CC bytes to the renderer only while subscribed, `liveStudio` is on and the profile is unlocked. `MidiControlPump` gained an optional `tap` so the existing lease reader is reused (no second reader on the same input). Preload `api.audio.liveSoundboardMidi`. SoundboardPanel subscribes on mount, runs `createMidiPadInput` (pad rules stay in the controller), and unsubscribes on unmount.

## Tests (real output)
- `test/live-soundboard-padsd.test.ts`: 4 pass (press reaches facade and lock stops it; failing play() frees the pad; pump packet -> main tap -> renderer fires pad, locked profile forwards nothing; marker/replay reach the session and duck applies only with a mixer).
- With live-soundboard-bind/runtime and midiControlRegister: 19 pass, 1 fail (my first lease fixture), fixed, then 4/4.
- UI gate (item 8): 113 pass, 0 fail. `npm run typecheck`: clean.
- Harness paused (NO-APP-HARNESS): no app screenshots.

## Deferred / decisions
- Replay pad: the live service has no replay-save API; the effect is a no-op in LiveWorkspace.
- Duck apply: Live has no mixer; `applyDuck` returns false there. It applies once a music mixer is attached via `bindSoundboardSession({mixer, trackIdForPad})`.
- Player uses media elements, not the native audio-service graph, so video-only sessions stay service-free. Pads on protected media are not played (validSoundPath only allows local files).
- Unrelated dirty files (nodeEdit.ts, styles.css, UI baselines) were present on entry and not committed.
