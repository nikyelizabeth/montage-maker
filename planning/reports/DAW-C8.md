Task: DAW-C8 · Result: partial (all eight processors and the chains are done and tested; send/return chains, drag reorder, chain copy/paste UI, user presets and the renderer-to-engine hookup are not)

Changes:
- `native/audio-service/src/Dsp.h` (new): EQ (4 band), high/low pass (Butterworth 12-48 dB/oct), compressor (soft knee), look-ahead limiter (exact ceiling), gate/expander, delay (ping-pong), reverb (Freeverb topology); insert `Chain` with bypass and dry/wet glides (1/256 per sample), dry path aligned to the limiter's latency.
- `native/audio-service/src/RtEngine.h`: chains per track slot plus master, pre-fader on tracks and post-master-gain on the master, `Controller::setInsert` / `chainLatency`, heavy buffer pool for delay/reverb (control thread allocates, audio thread never does). Tracks without inserts keep the old arithmetic (bit-identical to before).
- `native/audio-service/src/Main.cpp`: `setInsert` request (v5), native validation, reply carries `latencySamples`.
- `native/audio-service/CMakeLists.txt`, `native/audio-service/test/dsp_test.cpp` (new): `mm-dsp-test` program.
- `src/shared/audioInserts.ts` (new): types, parameter table, defaults, validation, pure chain edits (add/remove/move/change/copy), factory presets.
- `src/shared/audioProtocol.ts`: `setInsert` request and validation. `src/main/audioEngine.ts`: `setInsert` on the session; positions remembered and resent after a service restart.
- `src/shared/music/model.ts`: `inserts` on tracks and master, `setInserts` command (one undo step, label), validation of stored chains.
- `src/renderer/.../InsertStrip.tsx`, `insertStrip.css` (new), `Mixer.tsx`: insert strip on each channel and the master (add insert or preset, bypass, move up/down, remove, parameter sliders, dry/wet; slider drags commit as one step).
- `test/dspEngine.test.ts`, `test/audioInserts.test.ts` (new); `docs/DAW-AUDIO-SERVICE.md`: section "Built-in processors and insert chains".

Commits: ea8e8e6 1.6.6 DAW audio: DAW-C8 built-in processors in the native audio service ... (see git log)

Checks:
- `npm run typecheck`: clean.
- `npm run build:native`: builds; `mm-dsp-test` passes (EQ peak/shelf within 0.1-0.5 dB, HP/LP slopes, compressor curve within 0.5 dB incl. soft knee and makeup, limiter peak never above the ceiling, gate/expander, delay echoes and decay, reverb tail and room-size ordering, bypass bit-exact, dry/wet, identical hash for 2 runs and for 64/480/4096-frame blocks, 0 allocations in render with all processors active).
- `npm test` (full, once): 2122 tests, 2121 pass, 0 fail, 1 skipped (existing). `rtEngine.test.ts` still passes.
- `npm run test:native`: 39/39 pass (real service, real device).

Agent findings: none consulted (not asked for in TASK.md).

Deviations / open questions:
- Not done, labelled planned (docs/DAW-AUDIO-SERVICE.md): send/return (aux) chains in the engine (needs the C7 routing matrix; chains on aux/bus tracks are stored as project data only), plugin delay compensation (reported latency only, as the task says), drag reorder (up/down buttons instead), chain copy/paste in the UI (the pure `copyChain` and tests exist), user-saved effect presets (9 factory presets only), CPU/buffer metrics per insert, clipping indicator in the strip (per-insert `meter` atomics exist in the engine but are not sent yet).
- The renderer is not yet connected to the engine for inserts: no IPC channel carries `setInsert` (the existing mixer has none for `setTrack` either). The session method and resend-on-restart exist and are tested for validation only; the live path comes with the mixer-to-engine hookup. So the insert strip edits project data and undo, and sound is covered by the native tests, not by an audible in-app run.
- Inserts only run while the transport plays; the 128-sample graph-swap crossfade renders the outgoing graph dry (documented).
- `src/renderer/src/styles.css` had an uncommitted change from before the task; it was left alone and not committed. CSS for the strip is in its own file.

In-app checks:
- Insert an EQ on a channel, bypass it, 1280x720: PASS (item added as `eq`, active; after click it is bypassed and `aria-pressed=false`; strip visible, no horizontal overflow). Screenshot: `planning/app/shots/c8-insert-strip-1280x720.png`. Script: `planning/app/checks/c8-run.mjs`.

Manual checks needed:
- Listen to the processors on real material once the engine hookup lands (sonic quality is not something the tests can judge); the numbers above only show correct behaviour.
- Look at the strip with a long EQ parameter panel open (it scrolls inside the strip at 120 px).
