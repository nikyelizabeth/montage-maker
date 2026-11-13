# CODEX-REPORT — FIX-rt-flood-test-timing
Agent: claude-opus
Result: done

Journey: no journey change (test-only). Unblocks lane B's merge, which failed only on this native test.

Full report: planning/reports/FIX-rt-flood-test-timing.md

Cause: Windows `sleep_for(500 us)` in the test's audio thread rounds up to the ~15.6 ms timer tick, so a fixed 100 ms wait gave only ~6-9 blocks (measured: 21-22 blocks in 309-323 ms). Not an engine stall: commands accepted in 0 ms, slowest callback <= 727 us, audio kept rendering after the last command.

Change: rt_test.cpp flood block waits until > 20 blocks AND >= 4 blocks after the last command (max 3 s) instead of sleeping 100 ms; every assertion kept, one stricter "not stalled" assertion added. No engine code changed.

Tests: build:native ok; test:rt 3x ALL PASSED; full npm test 4303 tests, 4300 pass, 0 fail, 3 skipped.

Follow-ups: none.
