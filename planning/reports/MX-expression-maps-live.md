# MX-expression-maps-live
Agent: claude
Result: done

## What
`buildInstrumentScore` (src/shared/music/instrumentScore.ts) now applies a track's `expressionMap` through `planExpression` over all of the track's clips: keyswitch once per articulation change, CCs, layered output notes. Clip notes are never modified. Tracks without a valid map take the unchanged path. Output above `EXPRESSION_CAPS.outputEvents` returns an error (nothing dropped silently). A mid-song start chases the last earlier keyswitch to render sample 0.

## Live path (decision)
Live playback (`src/main/instrumentLive.ts`, `audioPlaybackIpc.ts`) and offline/export all call `buildInstrumentScore` on Main, and the service only receives the finished wire score. So the live path gets the map with no change to the audio callback: no alloc, lock or wait there. `compileExpressionSnapshot` stays available for a future native-side live apply; no native code touched, so no hw.ps1 run. Harness paused.

## Tests
- typecheck: ok
- test/expression-maps-live.test.ts 4/4 pass with audioStems (hand-placed equality, keyswitch once, mid-song chase, no-map/clip notes unchanged)
- test/expression-maps.test.ts 5/5, inactiveTracks pass
- UI/command gate set not run: no UI or commands changed.

## Commits
7c95869ae (cp1) plus a follow-up commit for the mid-song chase and report.

## Journey status
No journey changed.
