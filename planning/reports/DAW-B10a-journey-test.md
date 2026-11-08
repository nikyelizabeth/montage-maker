Task: DAW-B10a-journey-test · Result: done

Changes:
- `test/musicJourney1.test.ts` (new): one headless test against the real native audio service (null device, no sound card). Steps: starter music project (120 bpm, 48 kHz) -> two audio sources added as clips -> snapped beat/bar placement -> move and trim (head and tail) through `applyMusicCommand` -> fader, pan and master -> sources streamed to the service -> play on the null device with capture -> WAV render twice (byte-identical SHA-256) -> 32-bit float render hash equals the real-time capture hash -> a flat-fader variant renders differently -> save (`writeAtomic`, JSON with `music`) -> reopen (`readMusic` deep-equals the saved section, serialized graph identical) -> render from the reopened state gives the same bytes -> no `.part` files left.
- No source, flag or doc changes. `FLAGS.musicStudio` stays off.

Commits: 31951d9 DAW 1.6.5: DAW-B10a-journey-test: headless journey 1 test against the real native service (...)

Checks:
- `node --import ./test/ts-hooks.mjs --test test/musicJourney1.test.ts`: 1 test, 1 pass, 0 fail, 0 skipped (native binary present, ~3 s).
- `npm run typecheck`: passed.
- Full `npm test` / `npm run build`: not run (not the last commit of the stage; the flag flip and docs are B10d).

Agent findings: none consulted.

Deviations / open questions:
- Audio file decoding is not exercised: the PCM is streamed to the service as the decoder would. Decode is covered by the existing audio tests.
- Save/reopen uses `writeAtomic` + JSON and `readMusic` because `src/main/storage.ts` imports Electron and can't load in Node tests. Project encryption and the real IPC save path are not covered here.
- The test is skipped (with a message) on machines without the built native binary, like the existing native tests; unlike them it lives in `test/` so `npm test` picks it up.
- Docs (HANDOFF "Exact next step" still stale about B8/B9) were not touched; TASK.md did not ask for it.

In-app checks: none (headless task).

Manual checks needed: none.
