# FIX-UIREVIEW-DAW-E3a2: track plugin slot UI shows its real state

Agent: claude-opus
Result: done

Journey: Music Studio "effect on a track -> play -> crash -> Re-enable" works in all 7 themes at 1366x768 and 1920x1080 (review script 110/110, was 98/100; builder harness:inserts 16/16). Fixed all 4 mediums (crashed / not-running slot toggle no longer shows green Active and cannot turn a crash into a user bypass; Ctrl K "Insert plugin..." opens the first audio/instrument track's plug-ins when none is selected; crashed strip chip has a warning colour, ⚠ mark and its own tooltip) plus lows L2, L3, L4, L6 (L5 resolved). npm test 3963/3966 0 fail 3 skipped, typecheck ok, build ok. Not done (visual polish): L1 chip width/truncation.

Full report: planning/reports/FIX-UIREVIEW-DAW-E3a2.md
