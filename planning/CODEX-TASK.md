## STATE (updated 2026-11-17 by claude-opus)
Last commit: (cp1 commit, this one)
Done: cp1 pure follower adapter src/renderer/src/preview/follower.ts (TransportFollower: onReport/step -> none/start/stop/seek/rate via masterPosition + correctDrift); test/previewFollower.test.ts 18/18 incl. all 10 drift fixtures within tolerance.
Next action: cp2 engine wiring behind a flag (preview/followTransport.ts + engine follow hook, followRate/followSeek), FLAGS.md row, harness on the null device.
Failing: none
Files in progress (uncommitted): none

Status: ready
Model: opus
Agents: claude-opus
Id: R13-transport-follower
Release: 1.6.15
Lane: A
Size: medium
Depends: R13-transport
Owns: src/renderer/src/preview/engine.ts (combined follower only), src/renderer/src/preview/**/follow*, test/**/follow*, docs/help/music/timecode-sync.md, docs/help/COVERAGE.md, docs/FLAGS.md (flag only), planning/reports/R13-transport-follower.md
Must-not-touch: stable checkout/data; runner/release scripts; src/shared/music/transportContract.ts and transportDrift.ts (contract: change only with a spec update); native/; video-only playback path
Patent: none known
Tests: npm run typecheck; targeted follower tests; full npm test + npm run build before last commit; one harness check of combined playback with the audio service on the null device

# Goal
Wire the combined/music preview to the R13 transport contract: video follows the audio master via `masterPosition` + `correctDrift` (docs/spec/2026-11-04-timing-model.md sections 2a/2b), dark behind a flag until the harness check passes.

## Checkpoints
1. Follower adapter (pure, in preview/follow*): takes each `transportState` (arrival time on the renderer clock), calls `masterPosition` and `correctDrift` once per displayed frame, returns rate/seek for the preview clock. Done when a unit test drives it with the fixture reports from test/fixtures/transportDrift.json and matches the tolerances there.
2. Engine wiring behind a flag (docs/FLAGS.md): preview clock rate/seek driven by the adapter only when `decideAuthority` says `master: 'audio-service'`; video-only path unchanged (never starts the service). Done when typecheck + targeted tests pass and the harness shows combined playback following the null-device clock.
3. Help: add the user-facing paragraph from spec section 2b to docs/help/music/timecode-sync.md (+ COVERAGE row). Done when the help test passes.

## Manager decisions
- Defaults: DEFAULT_DRIFT_POLICY unchanged; report delivery delay not compensated (spec 2b).
