# DAW-GAP-MT1-meter-engine — report

Agent: claude-opus
Result: done

Autocheck fix (2026-11-11, claude-opus): runner typecheck failed after cd29d950 (TS2769, test/loudnessFfmpegCrossCheck.test.ts:61,
`rows.at(-1)` is `string | undefined` for `assert.ok` message). Fixed by passing the local row string. `npm run typecheck` clean;
`node --import ./test/ts-hooks.mjs --test test/loudnessFfmpegCrossCheck.test.ts`: tests 1, pass 1, fail 0.

Journey status: no journey stage changes (engine + protocol only; no UI consumer yet, MT2 scopes own that). Video-only projects
are unaffected (the tap is off by default and lives in the audio service, which video-only projects never start).

## What / why
Live loudness metering for the master without touching real-time safety: the audio thread only copies its final output; all
analysis runs on the service's control thread.

- `native/audio-service/src/MeterTap.h` — SPSC ring (131072 stereo frames, 1 MiB), allocated by the control thread on first
  `Engine::enableMasterTap(true)` and passed to the real-time memory hook (locked like the other RT buffers). Audio thread:
  one relaxed load when off; when on, copies the whole block or drops it and counts `drops` / `droppedFrames` (like
  `meterDrops`). Hooked at the end of `Engine::render` (after master chain, output guard and DC removal = what the device gets).
- `native/audio-service/src/Loudness.h` — own BS.1770-4 / EBU R128 implementation: K-weighting designed per sample rate,
  momentary (400 ms) and short-term (3 s) every 100 ms, integrated (-70 LUFS absolute, -10 LU relative gate) and LRA
  (-70/-20 gates, P10..P95 of 10 Hz short-term values) on bounded 0.01 LU histograms with exact energy sums (memory constant
  for sessions of any length), true peak by polyphase oversampling (4x below 96 kHz, 2x below 192 kHz, 1x above; 48 taps per
  phase Kaiser-windowed sinc, integer-centred so phase 0 is the input sample), sample peak, maxima since reset.
- Protocol 11 (`Main.cpp`, `src/shared/audioProtocol.ts`): `loudnessTap {on}`, `loudnessRead`, `loudnessReset` reply with a
  `LoudnessReading` (-inf = `null`); while on, the `meters` event carries `loudness`; the tick drains the tap on any clock
  (device, null, fallback) and a sample-rate change starts a new measurement. Main passes it through `sanitizeLoudness` on
  `audio:meters` (only when present).
- `mm-rt-test soak/soakbuf ... loudness` option: tap on + analyser thread draining every 20 ms.

Touched modules: audio (native/audio-service: RtEngine.h, Main.cpp, new Loudness.h/MeterTap.h, tests, README contract),
core (src/shared/audioProtocol.ts), services (src/main/audioIpc.ts), tools (scripts/build-native.mjs), tests, docs.
README real-time rules list now includes `MeterTap::write`. docs/MAP.md regenerated.

## Checkpoints
1. Licence: own code, no library (libebur128 not vendored; FFmpeg `ebur128` QA/offline only, separate process). Rows in
   docs/THIRD-PARTY-AUDIO.md (3 rows) and docs/DEPENDENCIES.md refresh log. — done (c20b1bd3)
2. Tap + LUFS/TP/LRA on published cases — done (c20b1bd3). `npm run test:loudness` (mm-loudness-test), ALL PASSED:

| Case | Value | Got | Expected | Error | Tolerance |
|---|---|---|---|---|---|
| Tech 3341-1 -23 dBFS 20 s | M / S / I | -22.993 | -23.0 | +0.007 | ±0.1 |
| Tech 3341-2 -33 dBFS 20 s | M / S / I | -32.993 | -33.0 | +0.007 | ±0.1 |
| Tech 3341-3 -36/-23/-36 | I | -23.014 | -23.0 | -0.014 | ±0.1 |
| Tech 3341-4 -72/-36/-23/-36/-72 | I | -23.055 | -23.0 | -0.055 | ±0.1 |
| Tech 3341-5 -26/-20/-26 | I | -22.979 | -23.0 | +0.021 | ±0.1 |
| 3341-1 at 44.1 / 96 / 192 kHz | I | -22.991 / -23.011 / -23.020 | -23.0 | ≤0.020 | ±0.1 |
| S window (1.5 s -20 / 1.5 s -30) | S min/max | -22.590 | -22.596 | +0.007 | ±0.1 |
| M window (0.2 s -20 / 0.2 s -30) | M min/max | -22.590 | -22.596 | +0.007 | ±0.1 |
| Tech 3342-1..4 | LRA | 10.000 / 5.000 / 20.000 / 15.000 | 10 / 5 / 20 / 15 | 0.000 | ±1 |
| TP fs/4 45° 48 kHz (sample peak -9.01) | dBTP | -6.001 | -6.0 | -0.001 | -0.4/+0.2 |
| TP 1k / 5k / 9.6k / 15k / 19k @ 48 kHz | dBTP | 0.003 / -2.997 / -5.999 / -5.997 / -5.994 | 0 / -3 / -6 / -6 / -6 | ≤0.006 | -0.4/+0.2 |
| TP fs/4 @ 44.1 kHz; 24k, 19k @ 96 kHz (2x); 997 Hz @ 192 kHz (1x) | dBTP | -6.001; -6.001, -6.000; -1.000 | -6; -6, -6; -1 | ≤0.001 | -0.4/+0.2 |
| -90 dBFS only | I / LRA | none (gated) / 0 | gated | — | — |

   Tap: bit-identical stream at blocks 64/480/1024, 0 allocations during render, 0 drops while drained; tap off = nothing copied.
   Fixtures are synthesised from the Tech 3341/3342 definitions (1 kHz stereo sine segments), not the EBU WAV files (no download).
   True-peak cases use a 20 ms fade-in (an abrupt switch-on is a step whose interpolation ringing is a different, real peak).
   Offline cross-check (`test/loudnessFfmpegCrossCheck.test.ts`): bundled FFmpeg `ebur128=peak=true` on the same signals:
   3341-1..5 I = -23.0/-33.0/-23.0/-23.1/-23.0, 3342-1..4 LRA = 10.0/5.0/20.0/15.0, TP -6.0 — same expectations met (FFmpeg
   prints 0.1 resolution; 0.05 rounding allowed). Not bit-identical with FFmpeg and not claimed to be.
3. Protocol events + back-pressure — done (d9f2be4b). `test/native/audioLoudnessNative.test.ts` (in `test:native`), real
   service on the manual null clock: 20 s sine -> M = S = I = -23.004 LUFS, TP -23.01 dBTP, LRA 0, 960000 frames, 0 drops;
   reset -> frames 0, I null; flood (480000 frames advanced without draining): 131072 analysed + 348928 dropped in 1363 whole
   256-frame blocks, playback advanced exactly 480000; after reset, 48000 frames with 0 drops; off -> stops growing. v9 client
   refused "needs protocol 11" (audioServiceV2). Native flood (mm-loudness-test): 10 s undrained at 480 -> written 131040,
   dropped 348960 in 727 blocks, 0 allocations, recovery without further drops.
4. QUIET soak analysis-on @128 — done. planning/QUIET created; waited for planning/LANE-B-IDLE; then, same machine, back to back:

| Run (mm-rt-test soakbuf 120 128, 16 tracks) | Deadline misses | Callback overruns | CPU avg | CPU peak | Worst stall score | Working set max |
|---|---|---|---|---|---|---|
| analysis off (`npm run soak:rt:128short`) | 0 | 0 | 1.66 % | 10.25 % | 0.40 (schedule, late start 813 us) | 15.6 MB |
| analysis on (`npm run soak:rt:128short:loudness`) | 0 | 0 | 1.66 % | 13.42 % | 0.36 (schedule, late start 929 us) | 16.7 MB |

   Analysis on: 5760000 frames analysed, tap drops 0, integrated -22.64 LUFS, true peak -13.34 dBTP. Miss/overrun not worse
   than baseline (0 = 0). The higher single-callback CPU peak (13.4 % vs 10.3 % of a 2.67 ms budget) is one block; all 8
   worst stalls in both runs are "schedule (late start)" with mix busy ≤ 256 us, not the tap. +1 MB working set = the ring.

## Tests (actual output)
- `npm run test:loudness`: ALL PASSED (0 failures).
- `npm run test:rt`: ALL PASSED (also after the soak option was added).
- `npm run test:native`: tests 83, pass 82, fail 0, skipped 1 (real ASIO driver opt-in).
- `npm test` (full): tests 3782, pass 3779, fail 0, skipped 3 (run before the ffmpeg cross-check test was added; that test
  then passed alone: 1/1).
- `npm run typecheck`: ok. `npm run build`: ok. `npm run build:native`: ok.

## Decisions (Codex decision)
- Own implementation instead of libebur128 (MIT) or anything GPL: no new dependency, small, fully tested against the standard.
- Master tap only; per-track tap ("optional track" in the goal) not built — no consumer yet; the same MeterTap can be added
  per slot when MT2 needs it.
- Tap off by default; the protocol switches it on (UI will do that in MT2). Protocol bumped to 11 (old clients keep working).
- Integrated/LRA on 0.01 LU histograms (bounded memory) rather than storing every block.

## Manager: delete
- `planning/QUIET` (soak finished; content now says FINISHED). Moving it to planning/_to_delete/ was refused three times
  (`mv`, node rename, `git mv`). Lane B is idle until it is removed — please move it.

## Follow-ups
- None queued: the task scope is complete. MT2 (UI scopes / loudness display) is the existing next task and consumes
  `audio:meters.loudness` / `loudnessTap`.
- Not done (out of scope): per-track tap; real-device (Scarlett Solo 3rd gen) soak with analysis on.
