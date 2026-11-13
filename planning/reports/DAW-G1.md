# DAW-G1 report (MCU / HUI)
Agent: Claude
Result: partial

## Done
- cp1 protocol layer (commit 0930edc0): `src/shared/controlSurface/protocol.ts`, pure, no I/O. MCU decode/encode (14-bit faders incl. master, touch, rec/solo/mute/select/V-pot push, transport, bank/channel nav, V-pots, jog, LEDs, V-pot rings, meters, scribble-strip SysEx) and stateful HUI decoder (zone/port, fader MSB/LSB, V-pot, jog, ping) with encoders.
- Tests: `node --import ./test/ts-hooks.mjs --test test/controlSurfaceProtocol.test.ts` -> 6 pass, 0 fail. `npm run typecheck` clean. MAP regenerated.

## Not done (task stays `Status: ready`, STATE in CODEX-TASK.md is the handover)
- cp2 mapping to Mirage via the E8b dispatch (`src/renderer/src/store/midiControl.ts`), feedback sync, virtual-device test.
- cp3 device setup UI + per-profile settings + conflict refusal with MIDI-learn.
- cp4 help page, harness check (unit-level if no loopback), final report.
- Full `npm test`/build not run (only the last commit of the task requires it).

## Decisions
- Fader value scale is 0..16383 for both protocols; HUI 'flash' LED is sent as on (HUI has no flash).
