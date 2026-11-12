# DAW-E3b: hosted VST3 instruments on instrument tracks

Agent: claude-opus
Result: partial (code done; audible in-app check moves to 3530ca)

Journey: Music Studio hosted instrument. Service + offline render proven by native tests (sample-exact MIDI, one block latency, crash -> silence -> restart, render fails on host death). In-app: scan -> Instrument picker -> Instrument slot works; the host does not start in the app (`launch-failed`) because sandboxed slots are not staged into a container-readable folder (pre-existing since E3c2, affects effects too, HIGH) -> follow-up planning/queue/3530ca-DAW-E3d-sandboxed-slot-staging.md.

Full report: planning/reports/DAW-E3b-instruments-midi.md

- Commits: da75e902, f61d1d78, ea91beec, 4a80ffab, 142d8249 + this report commit.
- Tests: typecheck ok; pluginSlotRelay+pluginSlotProtocol 12/12; npm test 3993 all pass on rerun (first run exit 1, failing test not identified: truncated output); test:native 94/96 0 fail 2 skipped; build + build:native ok.
- In-app: npm run harness:instrument 8/14 (UI path pass; playback/crash steps fail because of launch-failed). Shot: planning/app/shots/daw-e3b-instrument-ready-1366x768.png.
- Queued: 3530c1-UIREVIEW-DAW-E3b-instruments-midi.md, 3530ca-DAW-E3d-sandboxed-slot-staging.md.
