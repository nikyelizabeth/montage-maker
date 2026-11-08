# DAW-D9 report

Agent: Claude (Haiku 5.5), 2026-11-06
Result: partial

Creator journey: none yet. Checkpoint 1 is a project-format field with no UI and no command, so nothing user-visible changed.

## Gate
- DAW-D8c done and DAW-D8c-F1 done (see planning/reports/DAW-D8c.md, DAW-D8c-F1.md). Gate passed.

## Audit (unchanged from the first pass)
- Instrument track type exists (`TRACK_TYPES` includes `instrument`, `drum`). No preset concept existed before this checkpoint.
- Music section is version 1, `MIGRATIONS` is empty. The new field is additive: no version bump, no migration.

## Checkpoint 1 (commit 18df88a): instrument preset field
- `src/shared/music/model.ts`: optional `MusicTrack.instrument?: MusicInstrument` (`{ preset: string; [unknown] }`); `INSTRUMENT_HOST_TRACK_TYPES = ['midi','instrument','drum']`; `MUSIC_CAPS.instrumentBytes = 8192`; validation in `validateSection`: must be an object, `preset` a 1 to 200 character name, host track type only, JSON size cap.
- Unknown preset ids are accepted and kept as written (opaque).
- Design review: senior-engineer, read-only, verdict APPROVE WITH CHANGES. Applied: host types midi/instrument/drum (not only `instrument`, because `addMidiTrack` creates `midi` tracks and `instrumentScore.ts` plays all three); size cap; specific corrupt reasons; tests for `__proto__` and migration pass-through. Not applied: none. Deferred to checkpoint 2: a `setInstrument` op through `edit()` undo, refusing wrong types.
- Tests: `npm run typecheck` clean. `node --import ./test/ts-hooks.mjs --test test/musicInstrumentPreset.test.ts`: 6 pass, 0 fail. `test/musicModel.test.ts`: 15 pass, 0 fail.
- Full `npm test` and `npm run build` not run: not the last commit of the task.

## Checkpoint 2 (commit 245d1ba): setInstrument command
- `src/shared/music/model.ts`: `{ op: 'setInstrument'; id; instrument: MusicInstrument | null }`. Refuses missing tracks and non-host types ("audio tracks cannot have an instrument"). `null` removes the field. The value is copied with spread, so unknown keys survive. Label: "Change instrument" / "Remove instrument".
- Undo: the command goes through `applyMusicCommand`, the same path as the other music commands, so it is one undo step through the existing edit path. No separate undo wiring was added and none was exercised in-app.
- Tests: `node --import ./test/ts-hooks.mjs --test test/musicInstrumentPreset.test.ts`: 8 pass, 0 fail. `test/musicModel.test.ts`: 15 pass, 0 fail. `npm run typecheck`: clean (exit output empty, no errors).
- One unintended write attempt (a node one-liner) was refused by the permission mode; nothing was written by it.

## Checkpoint 3 (commit 053c2ab): built-in presets and default templates
- New `src/shared/music/instrumentPresets.ts` (pure data): `INSTRUMENT_PRESETS` = `builtin.init` (exactly the native default voice), `builtin.keys`, `builtin.pad`, `builtin.bass`; `INSTRUMENT_TEMPLATES` = one template per preset for midi/instrument/drum; `builtinPreset(id)` and `defaultTemplateFor(trackType)`. Ids are stable; values are our own numbers (licence-clean, no third-party data).
- `SynthVoice` uses the names and ranges of `mmsynth::Parameters` (PolySynth.h: times 0..10 s, sustain/lfoDepth 0..1, gain 0..0.25, cutoff 20 Hz up to the native limit).
- NOT APPLIED: `Main.cpp` `addSource` still passes `mmsynth::Parameters {}`, so presets do not change the sound yet. The parameter transport is needed before any preset is audible; it belongs to a later checkpoint, and nothing is exposed in the UI.
- Tests: `npm run typecheck` clean (no output, exit 0). `node --import ./test/ts-hooks.mjs --test test/instrumentPresets.test.ts`: 7 pass, 0 fail.
- `npm run docs:map`: regenerated docs/MAP.md (1016 files), committed with the change.
- Full `npm test`/`npm run build` not run: not the last commit of the task.

## Run 4 (Haiku, 2026-11-06): no code change
- STATE was checkpoint 4. Gate re-checked: D8c and D8c-F1 are done, so the dependency is met.
- Checkpoint 4 was not started. Its parameter transport changes the native service protocol and `Main.cpp` `addSource`, which is native/audio/protocol work. CURRENT-RULES section 3 puts that on sonnet, and this run is Haiku. Result: partial, nothing committed.
- Needed before the next run: senior-engineer design review of the transport, then a sonnet run. The preset browser stays hidden until presets are audible.

## Run 5 (Haiku, 2026-11-06): no code change
- Same stop as Run 4: the next step is checkpoint 4 (native protocol), still on a Haiku header. Typecheck clean (`npm run typecheck`, no output). Nothing new since Run 4, so nothing was re-run beyond the typecheck. Result: partial.
- To proceed: set `Model: sonnet` in CODEX-TASK.md, then run senior-engineer on the transport design before coding.

## Run 10 (Sonnet 5.5, 2026-11-06): checkpoints 4 and 5 done
- Cp4 eb98447: optional per-track `voice` (10 fields, all required, ranges checked in TS validWireVoice and native parseWireVoice) on instrumentPrepare and renderOffline.instruments; OfflineSourceFeed::Track.voice. Design decided under the Manager decision (no separate senior-engineer run). Found and fixed builtin.bass q 1.2 -> 1 (native max q is 1).
- Cp5 91d9f8c: buildInstrumentScore sends the known preset voice (unknown or none = default voice).
- Tests: instrumentVoice 4/4, instrumentPresets 7/7, instrumentScore+Live+ProtectedReopen 19/19, native audioServiceV2 "instrument" 2/2 (voice changes the render hash, Init voice == default hash, bad voices refused), typecheck clean, build:native ok. mm-synth-test.exe direct run was denied (unattended); full npm test, test:native and build are still due before the last commit.
- Remaining: preset selection UI + audition/render, freeze/bounce (overlaps DAW-D16), help page, 1280x800 screenshots. Result: partial. Agent: Claude (Sonnet 5.5)

## Run 11 (Sonnet 5.5, 2026-11-06): 7b audited, no code change
- Cp6a/6b/7a were committed earlier (9d079d5, b5c59d9, 39e9b3d). For 7b, deriveAudio has no caller anywhere (grep: only derivedAudio.ts itself); there is no IPC, preload or renderer path, and no policy for where the derived source file lives, how a project owns and saves it, how protected profiles register it (registerProtectedAudioOutput manifest), or how an undone freeze's orphan file is cleaned. docs/1.6.6-availability.md already lists C12 as unavailable. Guessing that policy would be a security/storage decision, so I did not build a menu item (no fake feature).
- Next: write the destination/retention design, one senior-engineer review, then IPC + preload + hidden menu item + harness check + help page. No tests run (no code change). Result: partial. Agent: Claude (Sonnet 5.5)

## Next action (older, superseded by Run 10)
Checkpoint 4: preset browser UI behind musicStudio and the parameter transport (service protocol change, so senior-engineer design review first). Presets must not be shown as applied until the sound changes.
Checkpoints 5-7 (preset browser UI, audition and render, freeze/bounce (overlaps DAW-D16, do not duplicate), help and 1280x800 screenshots, protected save/reopen identity) remain. Split any checkpoint over 1-3h into a numbered queue file first.

## Deviations / limits
- The task header says `Model: haiku`, but this touches the project format, and CURRENT-RULES section 3 asks for sonnet for migrations. The run was Haiku; the change is additive and small, and the design was reviewed. Owner may want a Sonnet pass for checkpoints 2 onward.
- Bash: compound commands were refused in unattended mode; each command was run as a single simple call.
- Platform/hardware: none exercised (no UI or native work in this checkpoint).
