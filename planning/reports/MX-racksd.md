# MX-racksd report
Agent: claude
Result: partial (native service + UI + proof done; app-side wiring queued as MX-racksd2, planning/queue/2300a11e-MX-racksd2-app-wiring.md)
Patent: no patent-relevant technique added (key/velocity zone routing, standard instrument-rack practice); none recorded.

## Commits
- cc876dabb cp1+cp2: service wiring + rackSet (Main.cpp, SourceHost.h, audioProtocol.ts, pluginSlotProtocol.ts, rackServiceNative test, music-racks-protocol test)
- 298541af9 cp3: RackPanel UI, setTrackRack helper, MusicInspector mount, music-racks-ui test
- final commit: cp4 proof test, pluginSlotProtocol test update, MAP regenerate, report

## What
- Rack instrument track: `instrumentPrepare`/`renderOffline` track `rack: {slots, snapshot}` -> RackInstrumentSource over hosted instruments in plugin slots -1..-4 (PluginSlots links keyed by track+slot; PDC of a rack = max of its instruments).
- `rackSet {track, snapshot}` publishes a snapshot on the control thread (protocol 42, no bump).
- Codex decision: layer slot -1 stays the existing instrument slot; extra rack instruments use -2..-4 (smallest change to the slot model).
- UI: RackPanel (shared ui components), each edit one "Change rack" step (drags coalesce).

## Tests (real output)
- npm run typecheck: ok
- test/native/rackServiceNative.test.ts: 2/2 (key split 0.25/0.125/0.375, live floatHash == offline floatHash, macro 0/0.5/1 via rackSet)
- test/music-racks-protocol.test.ts 2/2; test/music-racks-ui.test.tsx 3/3; test/music-racks-protected.test.ts 2/2 (no plaintext rack canaries in sealed file, reopen identical, pre-rack save byte-identical)
- Regression group (protocol, plugin slots, instrument, audioServiceV2, rack native): 62/62
- qaUi/shortcutSnapshot/automation/uiSecurity: 113/113
- Full npm test: first run 2 failures (test/pluginSlotProtocol.test.ts asserted slot -2 invalid: updated to -5, deliberate contract change); rerun: 7427 testcases, 0 failures
- build:native ok (Main.cpp compiled, all native test exes built)
- docs:map regenerated; lint:boundaries: warnings only (pre-existing)
- Harness paused: no app screenshots.

## Not done
- App/main-side sending of rack tracks and slots (MX-racksd2). Until then a stored rack is editable but not played by the app.
- UIREVIEW-MX-effects-racks stays in queue-hold.
