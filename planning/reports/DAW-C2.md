Task: DAW-C2 · Result: partial

Changes:
- `native/audio-service/src/RecEngine.h` (new): multitrack recording core. Per-track SPSC rings, 1..8 input channels per track, clamped gain, peak (read-and-reset), sticky clip latch, lost-frame accounting (a full ring never blocks and never discards silently), software monitor mix (mono centred), `drain()` for the writer thread.
- `native/audio-service/test/rec_test.cpp` (new) and `CMakeLists.txt`: `mm-rec-test.exe`.
- `src/shared/music/recording.ts` (new): input-assignment check against DAW-C1 layouts, default assignment, gain clamp, monitor state machine (off/auto/software/hardware; hardware is labelled unavailable, not swapped), arm rules, peak-hold meter with clip latch, `latencyIndicator()` from the protocol v2 `transportState` report (compensation is null without a report or on the null clock).
- `test/recEngine.test.ts`, `test/recording.test.ts` (new).
- `docs/DAW-AUDIO-SERVICE.md`: new section (what is done, what is not).

Commits: 00dd36f "1.6.6 DAW recording: DAW-C2 recording core (partial): ..."

Checks:
- `npm run build:native`: ok.
- `npm run typecheck`: clean.
- `test/recording.test.ts`: 8/8 pass.
- `test/recEngine.test.ts`: pass (about 19 s). It covers two inputs (a stereo track plus a mono track) for 60 s at block sizes 480, 64 and 4096 with a stalling writer thread. Sample counts equal the length and every sample is exact. No allocation in `process()`. Overflow is counted. Input loss keeps the written audio.
- Full `npm test` and `npm run build` not run (the task says the full suite is for the 3398 prep).

Agent findings: none consulted.

Deviations / open questions:
- NOT done: the pipe requests (configure inputs, arm, start/stop, status/meters per track), the call from the device callback in `Main.cpp`, and the renderer wiring (live meters, arm, monitor mode and latency from reports). Reasons: it adds new IPC with validators on both sides plus parity tests (the senior-engineer trigger in CLAUDE.md), and the drain needs a real sink. The crash-safe file capture is DAW-C5, so I did not invent a temporary in-memory sink in the service. Suggest a follow-up task: "DAW-C2b service wiring", ideally after a short senior-engineer design pass on the protocol (v5 requests, status event, sink hand-off to C5).
- The "60 s with a busy UI" test is simulated: the audio side runs at 10x real time with a writer thread that stalls up to 60 ms of wall time (about 600 ms of audio). It is not a run against the live Electron UI.
- HANDOFF/CHECKLIST not updated, because the task is not complete.

In-app checks: none run. The Music Studio strip (arm button, meter) is the existing, unchanged Gallery UI and is not yet driven by live data.

Manual checks needed: none yet. After the wiring task, check on real hardware that two inputs record at once and that hardware monitoring shows as unavailable when the device does not support it.
