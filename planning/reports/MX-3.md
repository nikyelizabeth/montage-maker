# MX-3 clip gain envelope (Agent: Claude)

Result: partial (engine/model slice done and verified; UI, harness proof and help moved to queue/3440a-MX-3b-clip-gain-envelope-ui.md)

## Journey status
Music clip editing: no stage regressed. Files without an envelope are byte-identical in the graph and bit-identical in native output (tests below).

## What and why
- `src/shared/music/clipEnvelope.ts` (new): point type, validation (1..64 points, ascending, inside the clip, -96..+12 dB), defensive `readEnvelope`, reference rule `envelopeGainAt`, `sliceEnvelope` (split/trim), `envelopeToGraph`.
- `model.ts`: `MusicClip.gainEnv`, op `setClipEnvelope` (set/remove, one undo step), `splitClip` cuts the envelope at equal level, `trimClip` re-bases it, unreadable hand-edited data is kept untouched, unknown fields kept.
- `derivedAudio.ts`: reverse renders without the envelope and mirrors it onto a lone full-range clip.
- `audioGraph.ts`/`audioPlayback.ts`: `source.env` `[frame, linearGain]` pairs, validated, serialised only when present.
- Native `RtEngine.h`/`Main.cpp`: fixed 64-point arrays in `Clip` (no allocation on the audio thread), forward-moving cursor, protocol validation. Live playback and offline render use the same `fillAudio`, so parity is by construction.

## Commits
72a1a6af 1.6.8 DAW clip gain: MX-3 cp1 ... (Claude)

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/clipEnvelope.test.ts test/derivedAudio.test.ts test/musicClipEdit.test.ts test/audioGraph.test.ts`: all pass (5 new + 11 + 19 incl. graph; 0 fail).
- `npm run build:native` OK; `test/native/audioClipNative.test.ts`: 12/12 pass, including the new bit-exact envelope test (with clip gain, fade, a step point, bad envelopes refused) and a no-envelope checksum unchanged.
- Not run: full `npm test`, `npm run build`, other native suites (due at the last commit of MX-3b); no in-app harness (no UI changed).

## Deviations / notes
- Envelope ceiling +12 dB because the engine's clip gain limit is linear 4. (The pre-existing scalar clip gain allows up to +24 dB in the model but the graph rejects above +12 dB; not changed here, worth a look in MX-3b.)
- Git was dirty on entry (planning files, Testing/); left uncommitted.
- Follow-up: planning/queue/3440a-MX-3b-clip-gain-envelope-ui.md
