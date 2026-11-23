# MX-racksb report
Agent: claude
Result: partial (follow-up: planning/queue/2300a11c-MX-racksc.md)

## What
- `native/audio-service/src/RackRoute.h`: audio-callback rack core (zone/velocity routing with fades, voice cap with dropOldest/dropNewest). POD, fixed arrays, no alloc/lock/IPC. Mirrors `routeRackNote`/`RackVoices` in src/shared/music/rack.ts.
- `native/audio-service/test/rack_route_test.cpp` + CMake target `mm_rack_route_test` (mm-rack-route-test.exe).
- `test/rackRouteNative.test.ts` runs the exe; `test/music-racks-runtime.test.ts` asserts the same case table in TS plus macro 0 / 0.5 / 1 reaching snapshot gains and plugin params.

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/music-racks-runtime.test.ts`: pass 3, fail 0 (with test/music-racks.test.ts: 10/10).
- `cmake --build ... --target mm_rack_route_test` built; `test/rackRouteNative.test.ts`: pass 1, fail 0, "rack route: all checks passed".
- Not run: full npm test, build:native, mm-rt-test, qaUi (no UI/command change this step). Harness paused.

## Not done (checkpoints 1 wiring, 2 native, 3, 4)
SourceHost currently has one PluginInstrumentSource per track, so multi-layer fan-out needs a design choice (senior-engineer once) before wiring; UI and protected/preview proof are untouched. All listed in 2300a11c.

## Deviations / decisions
- Stopped at the verified core instead of wiring an unreviewed change into the RT source host. Patent: nothing new (own zone/fade maths).
- Dirty unrelated tracked files (ui baselines, styles.css, nodeEdit.ts) left uncommitted and untouched.
