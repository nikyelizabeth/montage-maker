# DAW-CARRY-2b report
Agent: Claude (Sonnet 5.5)
Result: done

## What
cp1-cp3 (earlier commits): routed engine graph, offline parity, insert updates on bus/aux/master.
cp4 (this commit): Mixer routing UI in `src/renderer/src/components/music/Mixer.tsx` (Output select, Add group / Add return, Add send with level and Pre/Post, remove send, polarity Ø; every change is one `musicCommand`, loops refused with the model's message). Bus and return strips now get a normal strip. `src/shared/music/availability.ts`: routing and bus/aux/folder tracks are no longer a render/playback refusal (MIDI/unknown track types, saved insert effects and comps still are). Help: `docs/help/music/basics.md`, `export-wav.md`, screenshot `docs/help/music/images/mixer-routing.png`. MAP regenerated.

## Evidence
- `npm test`: tests 2372, pass 2371, fail 0, skipped 1. `npm run typecheck` clean. `npm run build` ok.
- test/musicAvailability, instrumentScore, pianoRoll, audioPump, audioGraph: 37/37.
- Harness `planning/app/checks/daw-carry-2b-routing-ui.mjs` (via hw.ps1): output set to Group 1, 1 send, polarity pressed, unsupportedBanner false, playhead 16320 -> 90240 (moved). Screenshot planning/app/shots/166-carry2b-routing.png.

## Not done / follow-ups
- Harness did not save/reopen or render a WAV with routing (covered by model round trip tests and native offline-parity test only).
- Pre/Post toggle contrast is low in the screenshot (`.mu-toggle.on` style); folder tracks cannot yet be created from the UI; stereo only.
