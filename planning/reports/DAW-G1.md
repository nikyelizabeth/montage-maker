# DAW-G1 report (MCU / HUI)
Agent: Claude
Result: partial

## Done
- cp1 protocol layer (commit 0930edc0): `src/shared/controlSurface/protocol.ts`, pure, no I/O. MCU decode/encode (14-bit faders incl. master, touch, rec/solo/mute/select/V-pot push, transport, bank/channel nav, V-pots, jog, LEDs, V-pot rings, meters, scribble-strip SysEx) and stateful HUI decoder (zone/port, fader MSB/LSB, V-pot, jog, ping) with encoders.
- Tests: `node --import ./test/ts-hooks.mjs --test test/controlSurfaceProtocol.test.ts` -> 6 pass, 0 fail. `npm run typecheck` clean. MAP regenerated.

- cp2 mapping layer (commit 5c63512b): `src/shared/controlSurface/mapping.ts` `SurfaceMapper` turns events into setTrack (fader/pan/mute/solo)/arm/select/transport actions, banks of 8 + channel shift clamped to track order, and builds motor-fader + LED feedback (touched strip's fader is not driven). Virtual-device test: `node --import ./test/ts-hooks.mjs --test test/controlSurfaceMapping.test.ts` -> 7 pass, 0 fail; typecheck clean; MAP regenerated.

## Not done (task stays `Status: ready`, STATE in CODEX-TASK.md is the handover)
- cp2 remainder: applying SurfaceAction through the E8b dispatch (`src/renderer/src/store/midiControl.ts`) and sending feedback to the MIDI output; arm/record/sends/select have no store target yet (select has no selection state in the store). Waits on cp3 device plumbing.
- cp3 device setup UI + per-profile settings + conflict refusal with MIDI-learn.
- cp4 help page, harness check (unit-level if no loopback), final report.
- Full `npm test`/build not run (only the last commit of the task requires it).

## Decisions
- Fader value scale is 0..16383 for both protocols; HUI 'flash' LED is sent as on (HUI has no flash).
