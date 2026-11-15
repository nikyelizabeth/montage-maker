# FEATURE-acoustic-space-designer — report

Agent: claude-opus
Result: partial (cp1 + cp2 done; cp3 UI/help/harness in queue/3705c-FEATURE-acoustic-space-designer-ui.md)

## Journey status
Music Studio mixing journey: unchanged and still passing. New capability (not yet reachable in the UI): measure a room through the
interface and save it as a convolution-reverb impulse response. The UI step is the follow-up task, so no new journey stage is
user-visible yet and no tutorial/help page ships in this task (it ships with the UI in 3705c).

## What and why
Touched modules: `src/shared` (core), `src/main` (audio device controller, audio service supervisor, IPC), `src/preload`,
`native/audio-service` (protocol 29). Contracts read: src/shared/README.md, native/audio-service via MAP.

cp1 — sweep, capture, deconvolution (commit ceb6121af)
- `src/shared/music/spaceMeasure.ts`: exponential sine sweep (Farina) with 10 ms fades, regularised spectral division
  (H = Y·X*/(|X|²+1e-6·max|X|²)), onset detection (latency trim), level verdict (none < -50, low < -30, clipping ≥ -0.5 dBFS).
- Protocol 29 `measureSweep` (shared + native): the native `RoundTripCapture` now optionally plays a prepared signal instead of the
  click; `mmdev::sweepSignal` mirrors `sweepSample` exactly. Audio thread: same lock-free begin/step/end as the round trip (no
  allocation; the sweep is copied in `prepare()` on the control thread). Request fields bounded on both sides.
- `DeviceController.measureSpace`: sends the sweep, reads the chunked recording (bounded by MAX_SWEEP_FRAMES), deconvolves in main,
  trims to 1 ms before the direct sound.
- `AudioService.request`: a measuring `measureSweep` holds the service's single request thread for sweep + tail, so it gets a
  deadline of (seconds + tail) s + 5 s and pauses pings (same mechanism as device enumeration) — otherwise the 1.5 s ping
  watchdog would restart the service mid-measurement.
cp2 — space presets, save path, IPC (this commit)
- `src/shared/music/spacePresets.ts`: SpaceEdit (trim/length/fade in/out/normalise/reverse/low cut/high cut), SpacePreset,
  validation of untrusted data, `MusicSection.spaces` list helpers (malformed entries kept, not offered), `insertWithSpace` /
  `insertSpace` for the convolution reverb, float32 WAV encoder.
- `src/main/spaceIrStore.ts`: saves the edited IR. Protected project/profile: encrypted in memory with the domain key
  (`encryptChunked`) to `mmaudio:<domain>:<sha256>` + encrypted metadata, registered like recordings; plaintext never on disk.
  Plain: `<data>/spaces/<sha256>.wav`.
- `src/main/spaceDesigner.ts` + IPC `audio:space:measure|preview|save|clear` + preload `window.api.audio.space`: the IR stays in
  main memory (renderer gets a 240-bucket overview), cleared on every keyring lock.

## Codex decisions
- Deconvolution in main (TypeScript, offline) instead of native C++: the task's constraint is "offline, not on the RT thread";
  the native side only plays/records. Keeps one implementation tested at unit level and in the native test.
- Mono IR per measurement (one mic input). Stereo/true-stereo measurement is a later improvement.
- "Use from all studios": the convolution reverb exists in Music Studio and Music Video only; Video Studio has no insert chain,
  so dialogue room matching there is recorded as a follow-up idea, not built.
- No senior-engineer review: the encrypted save reuses the existing primitives (encryptChunked, protectedAudioPaths,
  registerProtectedAudioOutput, keyring domain keys) the same way protectAudioSource/RecordingStore do, and is covered by a test
  that checks no plaintext on disk, in-memory decryption, and refusal when locked. Recommend the 1.6.12 QA gate reads
  src/main/spaceIrStore.ts.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/spaceMeasure.test.ts test/spacePresets.test.ts`: 16 pass / 0 fail (deconvolution of a
  synthetic room with latency and -80 dB noise within -30 dB error; controller end-to-end with chunking; encrypted save: no RIFF
  header or sample bytes on disk, decrypts in memory to the same WAV, refused when locked; plain save content-addressed).
- Protocol files (asioDevices, audioProtocolV2, automationWire, pluginSlotProtocol, pluginStateProtocol, audioInserts,
  loudnessProtocol, convIrLoad, audioService, spaceMeasure): 90 pass / 0 fail.
- `npm run build:native`: built clean (Main.cpp, device_test.cpp recompiled).
- Native: `--test-name-pattern="measureSweep|measureRoundTrip" test/native/audioServiceV2.test.ts`: 2 pass / 0 fail (native sweep =
  makeSweep within 1e-6; the simulated cable deconvolves to a single tap at exactly the injected delay; bad fields refused; a v28
  client gets "needs protocol 29").
- `npm run typecheck`: clean.
- Full `npm test`: 5134 tests, 5125 pass, 1 fail, 8 skipped. The failure: `test/rtEngine.test.ts` "native real-time core: all
  headless tests pass" (110 s under 8-way concurrency; the multicore line reported worst join 11997.7 us at 3 workers). That test runs
  mm-rt-test.exe (RtEngine.h), which this task does not change. Rerun alone: `node --import ./test/ts-hooks.mjs --test
  test/rtEngine.test.ts` -> 1 pass / 0 fail (32.8 s). Treated as a load-timing flake; recommend the next QA gate records it in
  docs/FLAKY.md if it repeats.
- `npm run build`: built clean.

## Not done (in 3705c)
- Project op (`setSpaces`, one undo step), picker in the convolution reverb editor, measure wizard UI (level check, sweep, result
  preview + edits), Ctrl K command, help page, harness check + screenshots in all themes, UIREVIEW.
- "Edit…" of an imported IR file (needs decode-to-memory) — listed in 3705c as out of scope.
- Real-hardware run (Scarlett Solo 3rd gen): not run — hardware unverified.

## Follow-ups
- planning/queue/3705c-FEATURE-acoustic-space-designer-ui.md (prefix chosen to run right after 3705a1a, the convolution-reverb editor
  fix that touches the same panel; the original queue file name of this task was not found in planning/, so 3705b was assumed).
