# Immersive speaker calibration (IMM-calibration)

Status: model shipped (checkpoint 1-2a); engine + UI pending (see follow-up `2350a13b`).

## Audit (checkpoint 1)
- TS: `src/shared/monitorSpeakers.ts` — `SpeakerMaps {main, alt}`, roles left/right/sub, trim -24..+12 dB, delay 0..20 ms, outputs -1..63, LR4 bass management. Protocol 37 `monitorSpeakers` (`outs/trims/delays` fixed arrays of 3).
- Native: `native/audio-service/src/MonitorSpeakers.h` — `SpeakerStage`, `kSpeakers = 3`, stereo input (L/R master), identity bypass when default. `Main.cpp` handles `monitorSpeakers` (version 37, required fields `outs,trims,delays,bass,crossoverHz`).
- Registry: `src/shared/music/channelLayout.ts` `STANDARD_LAYOUTS` (mono .. 11.1.8, up to 20 speakers).

## Schema (additive, `schema: 1`)
`SpeakerCalibration { schema, layoutId, speakers: [{ role, out, trimDb, delayMs }] }` in `src/shared/speakerCalibration.ts`.
- Roles always come from the registry layout, never from input; unknown layout -> rejected; unknown/duplicate roles dropped; numbers clamped to the stereo limits; bad output -> default output.
- Persisted as an optional sibling key; the stereo `SpeakerMaps` are not rewritten. `fromLegacySpeakerMap` / `toLegacySpeakerMap` convert layout `2.0` both ways; Sub + bass management stay in the legacy map.
- Validation: duplicate device outputs are an issue unless both roles are explicitly allowed; "nothing played" is an issue.
- Test tone: pink noise, level capped at -20 dBFS (default -30, min -60), at most 10 s, only for a speaker that is played. The engine must clamp again and stop on blur/close.

## Engine plan (not built yet)
- Protocol: new type `monitorCalibration` (field-level `requiredVersion`, coordinated with IMM-binaural: take the next free version at implementation time). Older services never receive it; stereo projects keep sending protocol 37.
- Native: `CalibrationStage` next to `SpeakerStage` in the same monitor stage (no second stage): per-speaker trim ramp + delay ring (fixed capacity allocated at construction, up to 20 speakers), N-channel input only when the master is N-channel; for a stereo master with an N-channel device it is a no-op beyond L/R. Test tone generator is audio-thread-only (precomputed pink noise table, no allocation, no locks).
- RT rule: no allocation, lock, IPC or disk on the audio thread; control thread stores atomics then bumps a generation counter.

## Out of scope
Room measurement (deferred to 1.8.8b); changing drivers, device gain or OS settings; real-interface claims without OWNER-PRESENT.
