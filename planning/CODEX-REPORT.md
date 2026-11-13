See planning/reports/ST6c2-mtc-leader-native-send-and-drift-run.md

Journey status: the Music / Music Video sync stage now also leads another machine over MIDI timecode (Send MTC). No stage regressed; the LTC loopback follow still locks in the app.

Agent: claude-opus
Result: partial. cp1-cp3 + cp5 are done. cp4, the one-hour drift run, needs the owner's Scarlett (unplugged and held) and QUIET. It is in planning/queue-hold/3587cca-ST6c2b-timecode-drift-run.md.
- cp1 5054b9db: native `midiOutputSystem` (protocol 26). It adds a separate MTC system queue on the MIDI output worker, with sends at their due time and an epoch cancel. TS and native validators agree. audioServiceV2 27/27; test:native 118 pass, 0 fail, 2 skipped.
- cp2 3fecbb28: `MtcLeaderPump` in main queues quarter frames 40 ms ahead on the host clock. Play, locate and stop cancel and send one full frame; Off, lock and quit cancel. mtcLeaderPump 5/5, timecodeSyncSettings 10/10.
- cp3 0d51e9e8: "Send MTC" card plus help and spec. The in-app check passes 40/40 (1366x768) and 23/23 (1440x900, 7 themes). In the app, the virtual output received 101 quarter frames/s while playing and none after stop.
- Full npm test: 4495 tests, 4492 pass, 0 fail, 3 skipped. Build ok. MAP current.
- Follow-ups: queue/3587cc1-UIREVIEW-ST6c2.md, queue-hold/3587cca-ST6c2b-timecode-drift-run.md.
- Manager: unrelated pre-existing shot changes are staged in the index but not committed (unstage was refused); see the report.
