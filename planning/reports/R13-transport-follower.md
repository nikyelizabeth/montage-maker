# R13-transport-follower — Music Video preview follows the audio master

Agent: claude-opus
Result: done
Release: 1.6.15 · Lane A · Size medium

## What and why
In the Music Video studio the audio service is the master clock (spec docs/spec/2026-11-04-timing-model.md sections 2, 2a, 2b), but until now the video preview ran on its own clock and only met the music on a scrub. Music Play did not move the picture at all. The preview now follows the service's `transportState` reports: it starts and stops with the music, jumps after a loop or locate, and evens out small differences with a speed trim of at most 5 %.

## Changes
| Checkpoint | Files | Summary |
|---|---|---|
| cp1 `83ae85f90` | `src/renderer/src/preview/follower.ts`, `test/previewFollower.test.ts` | Pure `TransportFollower`: `onReport(rep, arrivedMs)` and `step(nowMs, followerSec, followerPlaying, ctx)` -> none / start / stop / seek / rate. It uses `masterPosition` (heard position, output latency removed, sync offset applied) and `correctDrift` with `DEFAULT_DRIFT_POLICY`, once per displayed frame. A report at another rate than the project rate is ignored. A stop report is acted on once, then the person may scrub. The picture only auto-starts when the master starts, so a picture the person paused stays paused. |
| cp2 `833973b39` | `preview/followTransport.ts`, `preview/engine.ts` (follower hook only), `follower.ts` (jitter filter), `test/previewFollowTransport.test.ts`, `docs/FLAGS.md`, harness | Wiring: subscribes to `onTransportState` (validated), active only when the flag is on, the linked Music Video timeline is mounted (`combinedLinkActive`), this engine is the active preview, and `decideAuthority({kind:'combined', service, device})` says `master: 'audio-service'`. The engine calls `tick` at the top of each frame (not while capturing). `followRate` (0.9..1.1, ignored while a user speed is set) keeps the preview's own sound on and the state shows rate 1. `followSeek` is not a user seek. On leaving the studio the rate goes back to 1. |
| cp3 (this commit) | `docs/help/music/timecode-sync.md`, `docs/help/COVERAGE.md`, `src/shared/offlineHelpPages.generated.ts` (regenerated) | Spec 2b paragraph plus scope (Advanced view, 5 %, 1x shown, paused picture, no device, video-only unaffected), and a "What was tested" row. |

### Decision: report jitter filter (in the adapter, contract untouched)
The first in-app run passed only narrowly. Drift reached 48.9 ms (mean 16.8 ms) and the trim swung between 0.95 and 1.05. The diagnostics showed the cause. The preview clock is smooth (±0.2 ms per frame) and the null clock is linear (≈10 ms spread). Reports, though, reach the renderer every 43–95 ms with **≈50 ms of delivery jitter** (main-process rate gate + IPC), and taken at face value that jitter reads as drift. The fix: each report's arrival is placed at its service time plus the **smallest delay seen in the last 1 s** (`JITTER_WINDOW_MS`). This removes the jitter. The constant part of the delay stays uncompensated, as the manager decision requires. `masterPosition`/`correctDrift`/`DEFAULT_DRIFT_POLICY` are unchanged.
- I tried a 2 s window: a 1 % bad clock then failed its 25 ms tolerance (26.1 ms), so I rejected it. With 500 ms, the in-app jitter case came out at 20.6 ms. 1000 ms is the best fit for realistic clocks.
- Fixture results (drift ms, before -> after the filter): ideal 1.0 -> 1.0; +100 ppm 4.69 -> 4.92; -1000 ppm 14.68 -> 14.41; +1 % 3.91 -> 13.44; device ±500 ppm 3.96 -> 7.50; busy 20 Hz/30 ms 22.43 -> 6.00; outage +1000 ppm 3.82 -> 7.91; outage +1 % 18.06 -> 29.28 (tol 40); jumps 6.75 / 13.18, recovery 16 ms. Every case stays within its fixture tolerance. Only the pathological 1 % clock cases got worse, and they remain inside tolerance.
- I added two cases at the jitter measured in the app (15 Hz, 0–50 ms): 11.0 and 16.2 ms (tol 25).
- Spec 2b still says "Delivery delay of a report is not compensated" (still true). A one-line spec note about the jitter filter is proposed for the manager, since spec files are outside my Owns.

### Decision: flag on
The task said "dark behind a flag until the harness check passes". It passed 8/8 three times, so `TRANSPORT_FOLLOW = true`. `window.__mmTransportFollow = false` turns it off per window, and the harness uses that to prove the off path.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/previewFollower.test.ts test/previewFollowTransport.test.ts` -> `tests 23 / pass 23 / fail 0`.
- `npm run typecheck` -> clean (tsc --noEmit, no output) after each checkpoint.
- `test/offlineHelp.test.ts` + `test/reach29CombinedMusicLanesHonesty.test.ts` -> 6/6.
- Full `npm test` (once, before the last commit): `tests 5869 / pass 5859 / fail 0 / cancelled 0 / skipped 10`, exit 0.
- `npm run build` after the last change: ok (electron-vite, main/preload/renderer built).

## Harness `planning/app/checks/r13-transport-follower.mjs` (isolated data, realtime null device, 1366x768)
Final run, 8/8 ALL PASS:
- Music Video studio (Advanced) open with the preview and the music lanes.
- Audio service on the realtime null device.
- Flag off (override): music plays (26 null-clock reports) and the picture stays paused.
- Flag on (default): music Play starts the picture; no preview Play was pressed.
- 4 s of play, 487 displayed frames after 1 s: **max 5.8 ms, mean 1.4 ms** from the master. Measured with the run's minimum delivery delay; raw-arrival reading 52 ms = IPC jitter.
- The trim stayed within 1 ± 5 % (it stayed at 1.0) and the state showed rate 1.
- Locate +6 s while playing: there on the next frame (0 ms), then within 3.2 ms for 235 frames.
- Stop: the picture paused at exactly the master's stop sample (12.366125 s both).
Shots: `planning/app/shots/r13-follow-playing-mirage-1366x768.png`, `r13-follow-stopped-mirage-1366x768.png`; data `r13-transport-follower.json`.

## UI self-review
No UI element changed. The playing shot shows the Advanced Music Video studio with the pause icon lit, speed **1x** (the trim is not shown as a speed), and the playhead moving on the linked timeline. It matches the existing studio layout, with no differences to list against the mockup (none of the layout was touched).

## Limits / follow-ups (written here; small enough not to need a task file)
1. **Quick view** of the Music Video studio has no linked timeline, so the follower is off there. The music transport is not shown in Quick view either. Covering it needs a studio signal from `App.tsx` (outside Owns).
2. **Real-device lip-sync** (output latency from a real interface) is untested; this run used the null device only. The code subtracts `outputLatencySamples` via `audiblePositionAt`.
3. Spec note proposed for 2b: "The follower removes report delivery jitter by timing each report with the smallest delay seen over the last second; the constant part of the delay stays uncompensated."
4. `combinedPlayheadLink` maps seconds<->samples without `sync.videoOffsetSamples`, while the follower uses it (via `masterPosition`). They agree while the offset is 0 (the default). A non-zero offset would make scrub and follow disagree. That belongs to the link's owner.

## Files outside Owns
- `src/shared/offlineHelpPages.generated.ts`: regenerated by `npm run help:offline:gen` from the help page this task owns (same practice as R12b).

## Manager: delete
none
