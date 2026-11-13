# DAW-G1 report (MCU / HUI)
Agent: Claude
Result: partial

## Done
- cp1 protocol layer (commit 0930edc0): `src/shared/controlSurface/protocol.ts`, pure, no I/O. MCU decode/encode (14-bit faders incl. master, touch, rec/solo/mute/select/V-pot push, transport, bank/channel nav, V-pots, jog, LEDs, V-pot rings, meters, scribble-strip SysEx) and stateful HUI decoder (zone/port, fader MSB/LSB, V-pot, jog, ping) with encoders.
- Tests: `node --import ./test/ts-hooks.mjs --test test/controlSurfaceProtocol.test.ts` -> 6 pass, 0 fail. `npm run typecheck` clean. MAP regenerated.

- cp2 mapping layer (commit 5c63512b): `src/shared/controlSurface/mapping.ts` `SurfaceMapper` turns events into setTrack (fader/pan/mute/solo)/arm/select/transport actions, banks of 8 + channel shift clamped to track order, and builds motor-fader + LED feedback (touched strip's fader is not driven). Virtual-device test: `node --import ./test/ts-hooks.mjs --test test/controlSurfaceMapping.test.ts` -> 7 pass, 0 fail; typecheck clean; MAP regenerated.

- cp3 device model (commit ee878a42): `devices.ts` + `test/controlSurfaceDevices.test.ts` 4/4.
- cp3b pump (this session): `src/main/controlSurfaceIpc.ts` `ControlSurfacePump` (reads each surface input via the E8b lease commands, decodes MCU/HUI, one `SurfaceMapper` per device with strip offset 8 x position, dispatches actions, sends full feedback, answers HUI ping, idles with no devices or during a recording take) + `registerControlSurfaceIpc` (`controlSurface:get/add/remove/learnConflict`, per-profile storage, lock/decoy forget). `SurfaceMapper` gained an optional `base` strip offset. `test/controlSurfacePump.test.ts` 4/4 (virtual device; mapping 7/7 and devices 4/4 still pass). `npm run typecheck` clean.
- KNOWN GAP: the audio service has no command to send MIDI bytes to an output (only output select/state/test), so feedback cannot reach hardware yet; `send` is injected and unit-tested only. Needs a native command (separate, native-owning task).

## Not done (task stays `Status: ready`, STATE in CODEX-TASK.md is the handover)
- Registering `registerControlSurfaceIpc` in the main bootstrap (next to midiControlIpc), preload bridge, and the renderer dispatch of SurfaceAction into the store (arm/select/sends have no store target yet).
- Settings dialog (device list, add/remove, conflict messages) and the E8b learn button calling `controlSurface:learnConflict`.
- Native MIDI output send command for feedback.
- cp4 help page, harness check (unit-level if no loopback), final report.
- Full `npm test`/build not run (only the last commit of the task requires it).

## Decisions
- Fader value scale is 0..16383 for both protocols; HUI 'flash' LED is sent as on (HUI has no flash).
