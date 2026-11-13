# CODEX-REPORT — ST6c-timecode-sync-app-wiring-and-ui
Agent: claude-opus
Result: partial (cp1, cp2, cp3a, cp4, cp5, cp7 done; native MTC send + 1 h drift run -> queue/3587cc-ST6c2-mtc-leader-native-send-and-drift-run.md)

Journey status: new stage "follow or lead another machine by timecode" (Music / Music Video): Settings > Audio & MIDI > Timecode sync (or Ctrl K) follows LTC or MTC, sends LTC, shows live status and runs Test loopback; in the real app the loopback locks at the start offset and tracks the playhead (st6c-timecode-sync 21/21). Real two-computer cabling unproven. No stage regressed.

Tests: full npm test 4465 tests, 4461 pass, 1 fail (UI-layer ratchet: view called window.api; fixed, architectureScaffolding 6/6 on rerun), 3 skipped; typecheck clean; build ok; new/changed suites timecodeSyncSettings 9/9, timecodeFollow 5/5, mtcLeader 7/7, timecodeSyncPump 2/2, commands/settings/shortcut snapshot 32/32. No native change (test:native not run).

Found + fixed: ST6b pump never saw LTC state with the real service (AudioReply envelope not unwrapped). Possible same issue in midiControlIpc lease parsing (not fixed; flagged).

Full report: planning/reports/ST6c-timecode-sync-app-wiring-and-ui.md. Shots: planning/app/shots/st6c-sync-*-{1366x768,1440x900}.png.
