# DAW-D16b — real-time bounce / freeze (EP-3)

Agent: claude-opus
Result: done
Date: 2026-11-09

## Journey status
Musician journey "freeze/bounce an instrument track" still passes (offline default unchanged; harness `rt-bounce.mjs` 7/7 on the built app). New stage: a real-time bounce with Cancel works in the app. No journey stage regressed (full npm test 0 fail).

## What and why
EP-3 asks for bounce/freeze in real time for processors that cannot render offline (real-time-only plugins, external hardware inserts), with latency compensation, progress + cancel, no partial files, encrypted output for protected profiles, and parity with offline.

Touched modules: native audio service (`RtEngine.h`, `Main.cpp`), shared protocol (`src/shared/audioProtocol.ts`), new pure module `src/shared/music/realtimeBounce.ts`, main render jobs (`src/main/audioRender.ts`, `src/main/derivedAudio.ts`, new `src/main/realtimeBounce.ts`, `src/main/audioPlaybackIpc.ts`), preload (`derive.instrumentBounce` mode arg, `derive.cancel`), renderer (`InstrumentFreeze.tsx`, new `store/instrumentBounce.ts`), help page, MAP, layer allowlist (shrunk by one).

- **Native capture (product path, not a test hook)**: protocol v8 `bounceArm {startSample, lengthSamples}` / `bounceRead {frames}`. The device callback copies the engine mix (before input monitor and test tone) of every frame whose *timeline* sample is in the armed range into a preallocated 2^18-frame SPSC ring. Frame positions come from `RtEngine::blockPositions()` (tagged per segment in `renderBlock`), so start/stop/locate inside a block are exact. A frame that does not follow the previous one (locate/loop) or a full ring sets `broken`. Callback: atomics only, no allocation, no locks, no waits (arming waits only for a callback inside `bounceWrite`, Dekker handshake with seq_cst). Audio stays in RAM; main writes the file.
- **Job path**: `RenderJobParams.realtime` → `AudioRenderJobs.captureRealtime`: `start` (stop, locate, arm the latency-shifted window, seed live instruments, play), drain `bounceRead` (4096 frames max per read, 20 ms poll), write through the same sinks (`.part` + rename, or MMENC2 `ChunkedWriter`), `stop` (transport stop, host stop, disarm) always runs. Cancel/failed/broken/stalled (10 s without audio) abort the sink: no partial file. Progress = the job's done/total in Jobs.
- **Mode + latency (pure)**: `chooseBounceMode` forces real time when an active insert has `realtimeOnly: true` or a `hardware` object; `bounceLatency` sums reported `latencySamples` (real-time-only plugins) and measured `hardware.roundTripSamples`, lists unmeasured hardware; `captureWindow` shifts the captured range later by that latency. Built-in processors' own latency is compensated inside the engine exactly like offline, so not counted twice. Main recomputes the mode from the track (the window cannot turn a forced real-time off).
- **UI**: shared `Select` "Bounce mode" (Offline default / Real-time) next to Freeze/Bounce, disabled with a short hint naming the processor when forced; while a real-time bounce runs: "Recording in real time…" + Cancel (`derive:cancel` cancels the derive job). Looping on → refused with a message.

## Codex decisions
- Real-time = capture of the live engine output in sync with the transport (not a paced offline render), because only that path can include real-time-only processing later.
- Looping is refused rather than switched off silently (never change user state); pre-roll is not used (parity with offline, which starts at the range start).
- Real-time output is always 32-bit float (derived audio format); `floatHash` for real-time results is `sha256:` of the PCM (FNV in JS would be slow for 30 min).

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/realtimeBounce.test.ts test/audioProtocolV2.test.ts test/derivedAudio.test.ts test/architectureScaffolding.test.ts`: 28 pass, 0 fail. New: mode/forced/bypassed, latency + window, wire validation v8, parity with 376 samples latency (byte-identical file + hash), cancel mid-bounce (no file, stop + disarm), broken capture, stalled transport, protected profile (MMENC2 only, no `RIFF` on disk).
- `npm run build:native`: built (pre-existing C4244 warning in dsp_test.cpp only).
- `npm run test:native`: tests 69, pass 69, fail 0. New real-engine test: product real-time bounce of a mid-timeline range (start 1234, 25000 frames, null clock) writes a file **byte-identical** to the offline render (sha256 equal; peak equal within 1e-12, the service prints 15 digits); a locate inside the range breaks it, the job fails with "interrupted", no file/.part.
- `hw.ps1 test-rt` (mm-rt-test, incl. "no allocation in render (guarded)"): ALL PASSED.
- Full suite (spec reporter to file): tests 3027, pass 3026, fail 0, skipped 1. (First full run failed 1: UI layer ratchet grew for InstrumentFreeze's 2nd `window.api`; fixed by moving both calls into `store/instrumentBounce.ts` and shrinking the allowlist entry.)
- `npm run build`: ok.
- `npm run docs:map`: regenerated (1331 files).

## In-app check
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/rt-bounce.mjs` on the final build: 7/7 (list mounted, Offline default, Real-time selectable, "Recording in real time" + Cancel shown, Cancel adds nothing, a full real-time bounce finishes and adds exactly one audio track). Real device present (WASAPI). Shots: `planning/app/shots/rt-bounce-recording-1280x800.png` (Read: list set to Real-time and disabled while busy, status + Cancel, playhead moving), `rt-bounce-done-1280x800.png`. Help image: `docs/help/music/images/instrument-bounce-realtime.png`.
UI self-check: no mockup board exists for the bounce controls (they live in the piano roll's More section); controls use the shared `Select`/`Button`; no explanation paragraphs in the UI (hint only when forced).

## Help
`docs/help/music/instruments.md` → "Offline or real-time bounce" (modes, forced real time, latency compensation, cancel, failure cases, looping, protected projects) + real screenshot.

## Not done / follow-ups
- No plugin host or hardware insert exists, so nothing sets `realtimeOnly`/`hardware.roundTripSamples` yet; the ping test that fills `roundTripSamples` belongs to the hardware-insert task (recorded in HANDOFF Unresolved issues). The capture taps the engine mix, so a hardware insert must return through the engine input path.
- Live instrument real-time bounce is not proven bit-identical to offline in a native test (audio fixtures are).
- Freeze/Bounce are not registry commands (Ctrl K / inventory) — pre-existing; for the UI review / a UX task.
- UI review queued: `planning/queue/3452b1-UIREVIEW-DAW-D16b.md`.

## Commits
See CODEX-LOG line / `git log` (one commit: "DAW-D16b ...").
