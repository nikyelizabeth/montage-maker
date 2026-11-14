# MX2d report

Agent: Claude
Result: partial

## What
cp1 (latency/PDC): `MonitorClient.setPathTracks(map)` declares which graph track each monitor source stands for; `applyPdc(report)` sends that track's `latencySamples` as `extraFrames` (only when it changes; 0 when the track or plugin is gone). Touched modules: src/main/audio/monitorClient.ts, test/monitorClient.test.ts, test/native/monitorNative.test.ts.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/monitorClient.test.ts`: 6 pass, 0 fail.
- `node --import ./test/ts-hooks.mjs --test test/native/monitorNative.test.ts`: 2 pass, 0 fail (new test: MirageStubLatency on track c, getPdc latency -> extraFrames -> monitorStatus extraMs equals frames*1000/48000).
- `npm run typecheck`: clean.

## Not done (moved to queue/3586b4-MX2e)
- Wiring applyPdc into the PdcPoller notices in main (the recording-track -> graph-track mapping does not exist yet).
- cp2 solo modes + monitor section, cp3 feedback detection, cp4 UI/help/screenshots/full test + build. Full npm test and build were not run (no last commit of the stage).

## Decisions
- Claude decision: extraFrames = PDC latencySamples of the mapped graph track.
