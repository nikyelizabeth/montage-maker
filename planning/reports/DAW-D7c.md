# DAW-D7c report: recorded-take scale fold (post-capture)

Agent: Claude (Sonnet 5.5)
Result: done
Lane: A (develop, montage-maker-dev)

## What / why
Per the manager decision (2026-11-07 02:00 PT) this implements option 1, a post-capture fold, not a live-input lock. The capture path, native layer and raw journal are unchanged.

- `src/shared/music/midiRecording.ts`: `buildMidiTake(..., scaleFold?)` plus `validateScaleFold`. The fold maps note pitches with the existing `scaleLockPitch`. Overlapping same input/channel/pitch notes merge (longer kept, max velocity), but only when the fold moved one of them. Poly-pressure follows the new pitch. Other CCs are untouched. The setting is stored as an optional `recording.scaleFold` field. There is no formatVersion bump.
- `src/main/midiTakePlacement.ts`, `midiCaptureHost.ts`, `midiCaptureIpc.ts`, `index.ts`: optional strict `scaleFold` on `place` and `placeRecovered`, and a `drumTracks` set (type `drum`) that is never folded.
- `src/renderer/.../TransportBar.tsx`: opt-in "Fold recorded notes to scale" checkbox with key and scale selects, off by default.
- Unfold: place again without the option, which rebuilds from the untouched journal. Nothing is deleted.
- Help: `docs/help/music/recording.md` section "Fold recorded notes to scale (optional)".
- Live monitoring through a fold: DEFERRED (row already in DEFERRED-FEATURES.md).

## Tests
- `npm run typecheck`: clean.
- `test/midiScaleFold.test.ts`: 9/9 pass (off/on/unfold round trip, recovery parity, overlap merge, poly-pressure, no merge when fold moves nothing, invalid settings, old-reader unknown field preserved, drum exemption, strict IPC shape).
- `midiRecording`, `midiCaptureIpc`, `midiTakePlacement`, `midiCaptureHost` tests: 36/36 pass.
- Protected-profile plaintext: the fold adds no disk write or new path (it only runs on data already recovered in memory); the existing protected-journal tests are unchanged and pass. No new dedicated test.
- Full `npm test`: tests 2453, pass 2452, fail 0, skipped 1.
- Not run: `npm run build`, and no in-app harness or screenshot for the new checkbox. The help page says so.

## Deviations / follow-ups
- Fold mode is fixed to `nearest` in the UI (the data supports up/down).
- The fold setting is per-session UI state, not per track. Drum tracks are exempt by type.
- docs/MAP.md not regenerated (no map script in package.json).
- Follow-up: a harness screenshot of the fold control.
