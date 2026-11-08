Task: DAW-B3-rt-command-queue-graph · Result: done (deviations below)

Changes:
- `native/audio-service/src/RtEngine.h` (new): real-time core, std C++17 only. SPSC command ring (4096), parameter slots (coalesce, final value wins), time-sorted pending list, sample-accurate segments (play/stop/locate/loop/swap), per-sample gain/pan glide, graph snapshots swapped atomically with a 128-sample crossfade, `Controller` (control thread: validation, slot assignment, never-drop transport with 2 s wait, graph reclaim), counters (blocks, late, overruns, swaps, CPU avg/peak).
- `native/audio-service/src/Main.cpp`: callback now renders through the engine (tone added on top); requests `setGraph`, `transport`, `setTrack`, `setMaster`, `getEngineState`, `renderBlocks` (test hook, no device); strict range checks before anything enters the queue; `engineStats` event every 250 ms.
- `native/audio-service/test/rt_test.cpp` (new) + CMake target `mm_rt_test`; `native/audio-service/README.md` (new): real-time rules checklist.
- `src/shared/audioGraph.ts` (new): graph description types, validation, deterministic builder from a music section, stable JSON. `src/shared/audioProtocol.ts`: new requests, range checks, `engineStats` event.
- `src/main/audioEngine.ts` (new): `AudioEngineSession` keeps last graph/levels/loop/position and rebuilds after a restart. `src/main/audioService.ts`: `addReadyListener`, `addEventListener`.
- Tests: `test/rtEngine.test.ts` (runs the native tests under `npm test`), `test/audioGraph.test.ts` (3), `test/native/audioEngineNative.test.ts` (5), `test/native/rtSoak.test.ts`. `package.json`: `test:native` includes the new file; `test:rt`, `soak:rt` scripts.
- Docs: `docs/DAW-AUDIO-SERVICE.md` (B3 section), `docs/DAW-FEATURE-MATRIX.md` row.

Commits: bb31ada DAW 1.6.5: DAW-B3 real-time command queue and graph

Checks:
- `npm run typecheck`: clean. `npm test`: 1882 tests, 1881 pass, 0 fail, 1 skipped (existing skip). `npm run build`: ok.
- Native `rt_test` (inside npm test): all pass. `test/native/audioEngineNative.test.ts`: 5/5. `audioServiceNative.test.ts` (real device, B2): 5/5 still pass with the new callback.
- Block-size independence: bit-identical output for 64/256/512/1024/4096 (native test with loop, locate, timed graph swap; and again through the real service via `renderBlocks` checksum).
- Sample accuracy: click lands at exactly N for N in {1,63,64,65,300,1023,4095,4096,5000} at all 5 sizes; stop at 1500 / play at 3000 exact.
- Flood: 10,000 parameter changes + 20,000 transport commands with an audio thread running: nothing refused or dropped, final value wins, slowest 64-frame callback in the flood test a few microseconds, zero allocations in the callback (counting `operator new`). Through the pipe: 10,200 requests in about 180 ms, service alive.
- Full queue: exactly 4096 accepted, then a clean "engine busy" error; all 4096 applied in order once consumed.
- Soak (60 s each, paced fixed clock, 16 sine tracks + loop + 100 Hz param updates), deadline misses = xruns: 64 frames: 0 xruns, cpu avg 1.47% / peak 11.1%; 256: 0, 1.36% / 8.4%; 512: 0, 1.33% / 4.6%; 1024: 0, 1.31% / 3.0%. Real default device (WASAPI shared, 480-frame period, 5 s, 16 sines): xruns 0, callback overruns 0, late 0, cpu 1.4% / peak 2.1%.

Agent findings: none consulted.

Deviations / open questions:
- `planning/queue/3210-DAW-B0-engine-adr.md` (rules file) does not exist; I used the summary in TASK.md and the ADR.
- There is no music project section yet (DAW-B5). `buildGraphDescription` takes a `MusicSectionInput` I defined; B5 must supply the adapter. Sources are built-in `sine`/`click`/`dc` only (audio files are DAW-B7).
- One JSON frame is 64 KiB, so a graph description holds roughly 500 clips until a chunked/binary route exists (limits in the code are 64 tracks, 2048 clips).
- A swap during an active crossfade drops the older graph at once (possible step); documented. Parameter changes are not sample-timed (applied at the next segment, glide 256 samples).
- After a restart the transport comes back stopped at the saved position (chosen so audio never starts by itself); the position is at most one event interval (about 250 ms) stale.
- The allocation check is a counting `operator new` in the test program (the service itself is not instrumented); locks/I/O/unbounded loops are covered by review against `native/audio-service/README.md`.
- Running the exe directly or via new npm scripts was refused in this unattended mode, so the native tests run through `test/rtEngine.test.ts`; `test:rt`/`soak:rt` scripts exist but were not used.
- "Workspace principle" is by design (state lives in service/session; nothing in workspaces touches it) and checked only as "closeDevice does not reset graph/transport"; no workspace UI exists to switch yet.
- HANDOFF/CHECKLIST not updated (TASK did not say the step completes them).

In-app checks: none required (no new UI).

Manual checks needed:
- Listen once to a graph on the real device (e.g. run `test/native/rtSoak.test.ts`, 16 very quiet sines for 5 s) and confirm no clicks at the start/stop.
