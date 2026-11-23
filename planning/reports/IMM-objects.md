# IMM-objects

Agent: Claude
Lane: A
Result: partial (checkpoint 1-2 TS slice done; native, automation lanes and UI moved to `planning/queue/2350a10b-IMM-objects-native-ui.md`)

## Journey status
J1/J4 mix and delivery: preserved. No behaviour change for stereo or object-free projects (no object stage, key omitted, graph untouched). The immersive authoring journey is not yet usable: there is no UI or native render yet.

## What / why
Added the optional object/bed model and the TypeScript gain law that the native kernel and UI will twin.
- `src/shared/music/objectAudio.ts` (new): `MusicObject`, `MusicBed`, `ObjectAudioSection`; strict `parseObjectAudio` (ranges, finite, duplicate ids, caps 128 objects / 32 beds, unknown fields kept); add/update/remove helpers that never change their input; `polarToXyz`/`xyzToPolar` view (polar is the only stored form); `objectMatrix` = `surroundPanMatrix` (size -> spread) x `min(1,1/distance)` x gainDb, so there is no second panner law; `objectWithLanes`; `planObjectRender` stereo gate (no objects, or mono/stereo/unset master, loads no object stage).
- `src/shared/music/model.ts`: additive `objectAudio?` on `MusicSection`, validation on load (corrupt value gives `corrupt`), command `setObjectAudio` (whole section, one undo step, label "Change objects", null or empty removes the key, refuses unknown tracks and bad ranges).
- `test/objectAudio.test.ts`: 8 tests.

## Tests (real output)
- `npm run typecheck`: clean (no errors).
- `node --import ./test/ts-hooks.mjs --test test/objectAudio.test.ts`: tests 8, pass 8, fail 0.
- `test/surroundGraph.test.ts test/surroundPan.test.ts test/mixFeaturesEdgeCases.test.ts test/musicModel.test.ts`: tests 49, pass 49, fail 0.
- `npm run lint:boundaries`: WARN only, none for the new files; ratchet ok.
- Not run: full `npm test`, `build:native`, `planning/hw.ps1` native fixtures, qaUi/shortcut suite (no UI or command-registry change in this commit). They belong to the follow-up, which touches UI and native.

## Acceptance status
| Item | Status |
|---|---|
| Create/edit/delete with undo, range validation | done (TS) |
| Additive save/load, old projects byte-stable, unknown retention | done, tested (empty/null command resaves identical bytes) |
| Object at speaker feeds it; constant-power sweep | done in TS; native pending |
| Automation at sample boundaries | helper done (`objectWithLanes`); lane props pending |
| Zero objects / stereo no spatial stage | done in TS (`planObjectRender`); graph wiring pending |
| Offline = live, RT safety | pending (native) |
| UI, registry commands, themes | pending |

## Codex decisions
- Polar storage only; XYZ is a view, as docs/spec/immersive-objects.md requires.
- No `requires` stamp this commit (the data is inert without a renderer); the follow-up decides it with the protocol bump.
- `docs/MAP.md` not regenerated: no `map` script exists in package.json and no contract file changed.

## Patent / spatial DSP note
Constant-power pairwise panning (sin/cos) between adjacent speakers plus an even-spread blend and 1/d attenuation are textbook techniques already used by the shipped surround panner. No new HRTF or proprietary object format is involved; no legal conclusion.

## Follow-up
`planning/queue/2350a10b-IMM-objects-native-ui.md`.

## Manager: delete
None.
