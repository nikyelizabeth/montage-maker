## STATE (updated 2026-11-17 by claude-opus)
Last commit: cp3 (this one); cp2 833973b39; cp1 83ae85f90
Done: TASK DONE. cp3 help section in docs/help/music/timecode-sync.md + COVERAGE row + offline help regenerated; full npm test 5869/5859 pass/0 fail/10 skip; build ok; report planning/reports/R13-transport-follower.md. cp1 pure follower adapter (follower.ts). cp2 wiring: preview/followTransport.ts (flag TRANSPORT_FOLLOW, on after harness; window override __mmTransportFollow), engine follow hook + followRate/followSeek (trim keeps preview sound, state shows rate 1), jitter filter (least delay over 1 s) in the adapter, FLAGS.md row; previewFollower 21/21 + previewFollowTransport 2/2; harness planning/app/checks/r13-transport-follower.mjs 8/8 (null device, max 5.8 ms).
Next action: none (manager: limits 1-4 in the report: Quick view, real-device lip-sync, spec 2b jitter note, combinedPlayheadLink sync offset).
Failing: none
Files in progress (uncommitted): none

Status: done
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
