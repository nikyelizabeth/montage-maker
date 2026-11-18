# Timing model and transport authority (ARCH-1, 1.6.5)

Source: owner addendum `docs/roadmap/ADDENDUM-ARCH-2026-11-04.txt`, requirements 1, 2, 4, 5. Code: `src/shared/music/timebase.ts`, `src/shared/music/transportAuthority.ts`, `src/shared/audioProtocol.ts` (protocol v2), `native/audio-service/`. Protocol details: `docs/DAW-AUDIO-SERVICE.md`.

## 1. One timing model

`src/shared/music/timebase.ts` is the only place that converts between the time domains. Everything that schedules audio, or mixes music and video, goes through it.

| Domain | Unit | Notes |
|---|---|---|
| Audio / music | integer **samples** at the project rate (44.1/48/88.2/96 kHz) | the truth for anything audible |
| Musical | integer **ticks** (480 per quarter note) | tempo map links ticks <-> samples; ramps evaluated in doubles per segment, no accumulation |
| Video | integer **frames** at a **rational fps** (`{num, den}`, e.g. 30000/1001) | `FPS` table has the standard rates |
| Display / import | float **seconds**, **timecode** | never stored as truth for music code |

Conversions and rounding (all tested against fixtures in `test/fixtures/timebase/`):

| From -> to | Function | Rule |
|---|---|---|
| ticks -> samples | `TempoMap.ticksToSamples` | nearest sample |
| samples -> ticks | `TempoMap.samplesToTicks` | fractional ticks kept; `samplesToBbt` floors to a tick and returns `subTick` |
| samples -> frames | `samplesToFrames` | **floor**: a frame covers `[start, next start)`; exact integer arithmetic (BigInt) |
| frames -> samples | `framesToSamples` | **ceil** of the exact start, so frames -> samples -> frames is the identity; spans tile with no gap or overlap (`frameSpanSamples`) |
| seconds -> samples | `secondsToSamples` | nearest sample |
| seconds -> frames | `secondsToFrames(sec, fps, mode)` | `floor` (default: the frame shown at that time), `round` (nearest boundary, for imported cut points), `ceil`; a relative 1e-9 guard keeps an exact boundary on its frame despite float noise, so `framesToSeconds(n)` maps back to `n` in every mode |
| frames -> seconds | `framesToSeconds` | `frame * den / num` as a double (display only; schedule with `framesToSamples`) |
| frames <-> timecode | `framesToTimecode`, `timecodeToFrames`, `samplesToTimecode` | drop-frame only for 29.97 / 59.94; labels that drop-frame skips (e.g. `00:01:00;00`) are rejected on parse |
| music sample <-> video frame | `musicSampleToVideoFrame`, `videoFrameToMusicSample` | through `SyncModel.videoOffsetSamples`; latency is applied by the scheduler |

Tempo edits never move video frame times (tested). New music or combined code must not use float seconds for scheduling.

### Video code still on float seconds (migration list for 1.6.17)

The video model is **not** migrated now (owner constraint: no renderer rewrite). Project `fps` is a plain `number` (29.97 is stored as a float, not 30000/1001), clip times are float seconds, and frames are derived with `Math.round`/`Math.floor(x * fps + 1e-6)`. Found by searching for `* fps` and `/ fps`; the risk column says what goes wrong if left unchanged when music is aligned to video.

| File | Function / area | Risk |
|---|---|---|
| `src/shared/montage/edit.ts` | `splitClip`, trim, `retime`, `setIn`, scene duration snapping: `Math.round(t * fps) / fps` throughout | Medium. Each edit re-rounds to a frame in float; at 29.97 the grid is `k / 29.97`, which differs from `k * 1001 / 30000` by up to ~1e-4 s per frame k, growing with k. Music aligned on samples can be off by a frame near hour marks. |
| `src/shared/montage/layers.ts` | `Math.round(panel.offset * fps)`, `Math.round(a.duration * fps)` | Medium. Frame counts of long scenes can differ by one from the rational answer. |
| `src/shared/montage/background.ts`, `bgBand.ts` | interval/shift/offset in frames from float seconds; `(f0 - u0) / fps` back to seconds | Low. Short ranges; but segment boundaries feed export graphs (`main/bgSegments.ts`). |
| `src/shared/montage/effects.ts` | dynamic effect `every` seconds -> frames | Low. |
| `src/renderer/src/preview/engine.ts` | `Math.floor(t * fps + 1e-6)` frame index, `(Math.round(panel.offset * fps) + ...) / fps`, step-by-frame (`seek`), drift against decoders (`0.5 / fps`) | **High** for 1.6.9/1.6.17. The preview clock and frame picking are float; the `1e-6` epsilon is the only guard. Combined playback follows the audio clock through these. |
| `src/renderer/src/preview/decoders.ts` | `tol = 1 / fps`, `Math.abs(drift) > 0.5 / fps` | Medium. Decoder sync tolerances in float seconds; fine for follow-the-master but must use the reported position. |
| `src/renderer/src/preview/backgrounds.ts`, `monitorPainter.ts` | `vt.time - 0.5 / fps + frac / fps`, `scene.duration - 1 / fps` | Low. |
| `src/shared/player.ts`, `playerActions.ts` | frame step `index / fps`, clip in/out `Math.round(x * fps)` | Low. Player-only, no music. |
| `src/shared/parts.ts` | `partSamples`: `Math.round(((f1 - from) * rate) / fps)` | Medium. **Already frames -> samples**, in float; should call `framesToSamples`. Rounds per part, so part boundaries can differ by one sample from the exact answer. |
| `src/shared/montage/audio.ts` | `AudioEvent` (`at`, `in`, `duration` float seconds), `audioEvents()`, `loudnessKey` | **High** for 1.6.9/1.6.20. The mix input. The protocol's `OfflineMixEvent` is the sample-domain form; conversion is `secondsToSamples` once at the boundary. |
| `src/main/mix.ts`, `src/main/graphs.ts` | FFmpeg `amix` graph with `adelay`/`atrim` in float seconds; `-ss (at - 0.5) / fps` | **High** for 1.6.20 (replaced by the audio-service mix). |
| `src/main/bgSegments.ts` | `p.from / fps`, `p.count / fps` | Low. |
| `src/shared/exportFormats.ts`, `outputLimits.ts`, `estimate.ts`, `animatedWebp.ts` | `W * H * fps` rates, estimates, GIF/WebP delays | None for timing (estimates). Listed so nobody migrates them by mistake. |

**Adopted (1.8.1, 4844-TL-frame-model):** `RenderSettings.fpsRational` (`{num, den}`) is derived by `normalizeRender` from the legacy float `fps` via `fpsToRational` (timebase.ts): 23.976/29.97/59.94 become 24000/1001, 30000/1001, 60000/1001, integers become n/1, other rates their reduced milli-fps. `fps` stays authoritative and unchanged on disk (older builds read it; unknown fields are kept), and the rational is always re-derived on load so it can't go stale. **Adopted (1.8.1, 4845-TL-frame-consumers, checkpoint 2a):** `montage/edit.ts` snaps every edit (trim, split, slip, set length, speed, freeze, insert, ripple) to the rational frame grid (`frameLen`, `onGrid`, `toFrame` in that file, built from `fpsToRational`), so repeated edits at 29.97 keep whole frames with zero drift (`test/editFrameGrid.test.ts`). Callers and the `fps` number are unchanged. **Adopted (1.8.1, 4845b-TL-frame-consumers-preview-parts, checkpoint 2):** `shared/transport.ts` gains `framePos`, `frameSeconds`, `roundFrames`; `frameAt` now floors the rational frame position (fps via `fpsToRational`). `preview/engine.ts` uses them for the frame index, step, `laneFrameTime`, render frame/fraction and the clip-index sites, so stepping and trimming land on whole frames with zero drift on the rational grid (`test/transportFrames.test.ts`, 2M frames at 29.97). Measured: a float seek (`k / 29.97`) leaves the rational grid at frame 999998 (about 9.3 h). **Adopted (1.8.1, 4845c, checkpoints 1-3):** `partSamples` (`parts.ts`) takes the exact rational rate from `fpsToRational` inside the function and keeps `Math.round`, so the float 29.97 input no longer drifts (see the measurement below). `preview/decoders.ts`, `backgrounds.ts` and `monitorPainter.ts` use `frameSeconds` for their drift and tolerance terms (`1 / fps` becomes `frameSeconds(1, fps)`, frame indices use `frameSeconds(k, fps)`). `shared/timeline.ts` audit: no frame-index conversions (only duration sums and the display-only `formatTime`), nothing to convert. Still open: `preview/engine.ts` carries the same `/ fps` drift terms (out of 4845c's owned paths; follow-up), `layers.ts`, and the preview/export boundary checks.

**Measured (4845b, checkpoint 3, `test/partsBoundary.test.ts`):** `partSamples` rounding alone differs from exact `framesToSamples` by at most 1 sample (0.023 ms at 44.1 kHz, 0.021 ms at 48 kHz), within the ARCH-3 1 ms audio threshold. Its float `fps` input does not: at 48 kHz the offset from the rational grid reaches 1 ms at frame 29660 (about 16.5 min at 29.97) and 6.67 ms by frame 200000. Fixed in 4845c checkpoint 1: `partSamples` takes the rational rate inside (`fpsToRational`), keeping `Math.round`; its callers in `src/main/render.ts` are unchanged. The float input now matches the exact grid to at most 1 sample over 200000 frames at 44.1 and 48 kHz (`test/partsBoundary.test.ts`). Export part offsets change only for long 29.97 projects.

Order for 1.6.17: introduce `Fps` into the project model (migration from the float, mapping 23.976/29.97/59.94 to their rational forms); convert `preview/engine.ts` and `edit.ts` to integer frames; leave estimates and GIF/WebP alone.

## 2. Transport authority

Pure rules in `decideAuthority()` (`transportAuthority.ts`), tested for every case.

| Case | Master clock | Service started? | Notice |
|---|---|---|---|
| Video-only, or silent video | **preview clock** | **never** (video-only startup never starts the service, whatever its state) | none |
| Music or Combined, service ready, device working | **audio service clock** (device); video follows the reported position | already running | none |
| Music or Combined, service ready, device lost | audio service stays master on its **null device** (fixed-rate silent clock); playback continues | running | "The audio device was disconnected. Playing silently; sound returns when it is reconnected." |
| Music or Combined, service ready, no device at all | audio service on the null device (the app opens it with `openNullDevice`) | running | "No audio device is available. Playing silently until one is connected." |
| Music or Combined, service idle | preview clock until the service is ready | start it (`startService: true`) | none |
| Music or Combined, service unavailable / stopped (no binary, restarts exhausted) | **preview clock** takes over, silent | no | "The audio engine is not available. Playing silently." |

Never a crash or a hang: the service answers `ping` while on the null device (tested with a real device removed), and the supervisor's existing restart/backoff covers a dead service.

Following the master (`followerFrame`, `audiblePositionAt`, `serviceNowNs`):

1. The follower receives `transportState` reports (20-60 Hz). Each has the position, the service host time of that position, the output latency and the report's own service time.
2. Its "now" in service time is `reportTimeNs` plus its own elapsed time since the report arrived (`serviceNowNs`).
3. The audible position is `samplePosition + (now - hostTimeNs) * rate` while playing, minus `outputLatencySamples` (`audiblePositionAt`). Video shows `musicSampleToVideoFrame` of that.
4. If the follower's own position differs from that by more than `RESEEK_THRESHOLD_SAMPLES` (80 ms), it seeks; below that it slews. `driftSamples` gives the number.
5. Reports are never required for correctness of the music itself: the service plays on its own clock whether or not anybody listens. A late or missing report only makes the video slew or seek.

### 2a. AV transport contract (R13, `src/shared/music/transportContract.ts`)

Audio is the master clock. One master sample is the only stored position; every other domain is derived from it through `timebase.ts`, so they cannot disagree:

| Function | From -> to | Rule |
|---|---|---|
| `samplesToBeats` / `beatsToSamples` | sample <-> quarter-note beats | tempo map (ramps exact per segment); beats -> nearest sample; round trip within half a sample |
| `framesToBeats` / `beatsToFrames` | video frame <-> beats | via the frame's first sample and `SyncModel.videoOffsetSamples`; frame -> beats -> frame is the identity (tested for every sample rate x 8 frame rates x 3 offsets) |
| `positionAt(sample, tempo, sync, fps)` | sample -> `{sample, beats, bbt, frame, timecode}` | count-in (negative) clamps to 0; timecode drop-frame for 29.97/59.94; a tempo change never moves a sample's frame |
| `masterPosition(report, sinceArrivalMs, ...)` | latest `transportState` -> position now | `audiblePositionAt(serviceNowNs(...))`; a report rate other than the project rate throws |

Beats are quarter notes (480 ticks), independent of the signature denominator; `bbt` is the bar/beat display.

### 2b. Drift correction (R13, `src/shared/music/transportDrift.ts`)

The master (audio) is never corrected. The follower (video preview) calls `correctDrift` on each update (every displayed frame) with its own position, the master position from `masterPosition`, and the age of the report; it plays at the returned `rate` until the next update. `DEFAULT_DRIFT_POLICY`:

| Situation | Action |
|---|---|
| \|drift\| >= 80 ms (`reseekSec`, = `RESEEK_THRESHOLD_SAMPLES`) | seek to the master position (loop, locate, stalled decoder) |
| not correcting and \|drift\| <= 10 ms (`engageSec`) | hold, rate 1 |
| \|drift\| > 10 ms, or already correcting and \|drift\| > 2 ms (`releaseSec`) | slew: `rate = 1 - drift / (sr * 0.5 s)`, clamped to 1 +- 5 % (`maxSlew`) |
| report older than 250 ms (`staleMs`) | hold at rate 1, never seek (an extrapolated reading carries no information about the follower's own clock error) |
| master stopped | seek when off by more than 2 ms, so a paused picture matches exactly |

Hysteresis (engage 10 ms, release 2 ms) keeps the rate from fluttering on report jitter. Delivery delay of a report is not compensated (it is a few ms and shows as a small constant lag of the picture, inside the tolerances below).

Tolerances (fixtures `test/fixtures/transportDrift.json`, simulated by `test/transportDrift.test.ts`; drift = true follower - true heard master, after 2 s warm-up). Reference: EBU R37 lip-sync limits +40 ms (sound early) / -60 ms (sound late).

| Case | Tolerance | Measured |
|---|---|---|
| ideal clocks | 5 ms, 0 seeks | 1.0 ms |
| follower +100 ppm / -1000 ppm / +1 %, 0-10 ms report jitter | 25 ms, 0 seeks | 4.69 / 14.68 / 3.91 ms |
| device -500 ppm vs follower +500 ppm | 25 ms, 0 seeks | 3.96 ms |
| 20 Hz reports, 0-30 ms jitter, +1000 ppm | 40 ms, 0 seeks | 22.43 ms |
| 2 s report outage at +1000 ppm / +1 % | 25 / 40 ms, 0 seeks | 3.82 / 18.06 ms |
| master jumps +2 s / -5 s (44.1 kHz) | 1 seek, back within 25 ms in <= 100 ms | 16 ms / 16 ms |

The slew never exceeds 5 % in any fixture. `SyncModel.driftCorrection` stays a stored field only (no format change); the algorithm is this module.

User-facing explanation (for the help page when the combined preview is wired to this contract): "In music and combined projects the sound sets the time. The picture follows it: small differences are evened out by playing the picture very slightly faster or slower, so you will not see a jump; after a jump in the music (loop or locate) the picture moves straight to the new place."

Wiring the combined preview to this contract is 1.6.9. ARCH-1 delivers the contract, the service side, and the pure rules; the renderer does not use them yet (no renderer rewrite now).

## 3. Real-time isolation

- The audio callback (device or null-clock thread) does not wait on IPC, the renderer, disk or a lock. It renders through the lock-free engine, updates atomics, and publishes its position into a seqlock (`ClockSnap`: five relaxed/release stores, no call).
- Commands reach it only through the 4096-entry SPSC ring (B3). Parameters are atomic slots.
- `transportState` is built and sent by the **control thread** (`Engine::tick` -> `reportTransport`), which reads the snapshot with a bounded retry loop and never blocks the writer. Rate-limited to `1000 / hz` ms (default 30 Hz; `setTransportReports` 20-60, or 0 = off), 4 Hz heartbeat when stopped and still.
- Tests: `test/rtIsolation.test.ts` (source rules: nothing forbidden in the callback body, render path or null thread; reports only from `tick`), `native/audio-service/test/rt_test.cpp` (no allocation, queue stress, **torn-read-free snapshot while the writer runs unthrottled**), `test/native/audioServiceV2.test.ts` (report cadence, ordering, device loss on real hardware).

## 4. Pipe security

- The **service creates the pipe**; main connects (this reverses the B1a arrangement, because Node cannot set a security descriptor on a pipe it creates). `CreateNamedPipeW` with a protected DACL of one ACE (full access for the current user's SID; no SYSTEM, Administrators or Everyone), `PIPE_REJECT_REMOTE_CLIENTS`, `FILE_FLAG_FIRST_PIPE_INSTANCE`, one instance (the name cannot be squatted and a second client cannot connect).
- After `ConnectNamedPipe` the service checks that the client's process id equals its own parent's (the process that started it); anything else is dropped (exit 6).
- Pipe names must start `\\.\pipe\mm-audio-` (else exit 2). The name has 96 random bits and is passed only on our own command line. If nobody connects within 20 s the service exits (5), so it cannot linger.
- `getSecurity` reads the DACL back from the **live** handle (`GetSecurityInfo`): `aceCount`, `onlyCurrentUser`, `daclProtected`, `sddl` (for tests only; the SID does not go to logs or diagnostics).
- The Node stub used by `npm test` still creates the pipe itself (`serviceCreatesPipe: false`) and is never the engine.

## 5. Encrypted profiles

- The service never writes plaintext of protected media to disk. The `renderOffline` request carries no paths: audio sources are opaque ids registered with the service, and the output location will be given by main as a staging file under the profile's protected staging area (B8).
- Profile lock, logout and quit already call `stopAudioService()`, which asks for a clean shutdown and kills the process after 1 s. Anything in flight, including an offline render, ends with the process; B8 must write to a temp name and delete it on cancel or start (test it there).
- The pipe is per user and per launch; no profile data, keys or paths cross it (unchanged rule from B1a).

## 6. Analysis, MIDI visual events and shared automation (ARCH-2, 1.6.5)

Data lives in the optional `Project.music` sections `analysis`, `midiVisual` and `automation` (`src/shared/music/`). They are optional: a project without them loads and saves unchanged, and the music section stays at version 1 (older builds keep unknown keys). Each section is validated with its caps checked before any element is read, so corrupt data cannot allocate or loop without bound; a bad section makes the music part `corrupt` (kept unchanged, editing off), like any other music error.

- **Analysis (`analysis.ts`).** The project holds only references: media id, SHA-256 content hash, analyser id and version, sample rate, hop size, `protected`. Values (`AnalysisData`: dBFS RMS per hop, band levels, onset and beat sample positions, tempo estimate) live in the shared render cache under `analysisCacheKey` (content hash + analyser id + version + hop). Protected media's analysis is stored in the private location only (`analysisStorage`), the same rule `privateRender.ts` applies to renders; nothing made from protected media goes to the shared cache. Sampling is pure: `rmsAtSample` / `bandAtSample` map a project sample to a hop with exact integer arithmetic (`floor(sample * analysisRate / projectRate) / hop`), and `rmsAtFrame` samples the first sample of a frame through `timebase.ts`, so video effects read analysis the way they read keyframes. Only a deterministic test analyser (`analyseRmsTest`, `test-rms` v1) exists so far.
- **MIDI visual events (`midiVisual.ts`).** Mappings take a note or CC (channel and number, or any) to a keyframe property (`KF_PROP_NAMES`), linearly from `low` (source 0) to `high` (source 127). Events carry musical ticks and are converted tick -> sample (tempo map) -> video frame (`samplesToFrames`, after the sync offset). Events before video frame 0 are dropped. `visualValueAtFrame` holds the last value between events.
- **Automation (`automation.ts`).** One curve model for audio and video. Points are musical ticks (`anchor: 'musical'`, follow tempo changes) or absolute samples (`'absolute'`). Audio evaluates at a sample (`automationAtSample`); video evaluates at a frame, which maps to its music sample via `videoFrameToMusicSample` (`automationAtFrame`). Easing and ranges are the keyframe ones: the same `Easing` type and `ease()`, the same `KF_PROPS` ranges (`volume` is the same dB offset as track gain; `pan` is audio-only). **Relation to keyframes:** `keyframes.ts` is unchanged and remains the item-local, seconds-based track for video items. `automationPointsFromKeyframes` converts a keyframe track to absolute automation points, so the two give the same values at the same time (tested).
- **Real-time thread.** The audio callback never reads this data: no analysis, MIDI or automation value is read on the RT thread, and nothing in these sections crosses the audio pipe. Video effects read cached analysis and evaluated automation on the render/preview side. Live meter values are the only audio-side data the UI reads, and they go through a lock-free buffer that the audio thread writes (atomics, as in section 3); the UI never waits on the audio thread.
- **Not done in ARCH-2:** analysers beyond the RMS test, the cache writer and reader, UI, and wiring automation into the video renderers. `musicMediaUses` (relink and missing media) does not yet cover analysis references.
