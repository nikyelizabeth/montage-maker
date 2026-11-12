# FIX-UIREVIEW-DAW-E3b-instruments-midi: honest instrument picker texts + two groups

Agent: claude-opus
Result: done

Journey: instrument track -> hosted plugin instrument -> hear it is still blocked in-app by the host not starting (launch-failed, 3530ca); no stage regressed.

Full report: planning/reports/FIX-UIREVIEW-DAW-E3b-instruments-midi.md

- M1 picker value follows the runtime slot state (`instrumentPickerLabel`, never "Playing"); M2 reason codes -> plain sentences (`slotReasonText`); M3 "Instrument" / "Effects" Section groups + "Add effect"; L1 dimmed Level; L2 help; L3 Badge; L4 Ctrl K description.
- Tests: typecheck ok; pluginSlotTexts + pluginSlotRelay 8/8; full npm test 3972 tests, 3969 pass, 0 fail; build ok; MAP regenerated.
- In-app: harness:instrument 12/18 (4 new checks pass, 6 pre-existing host-start failures -> 3530ca); 7 theme shots planning/app/shots/daw-e3b-fix-dialog-*-1366x768.png; crash/Re-enable state untested.
- Follow-up: planning/queue/3530c1b-UIREVIEW-FIX-DAW-E3b-instruments-midi.md.
