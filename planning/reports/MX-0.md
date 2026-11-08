# MX-0 report
Agent: Claude
Result: done

Mix engine foundations (cp1-cp7). Design note: docs/spec/2026-11-07-mix-engine-foundations.md.
Commits: 599ed04, 8ba67bd, d89a758, b72e191 (cp1-4); 8f86517 (cp5); cp6+cp7 commit follows.
Touched: native/audio-service/src/RtEngine.h, Dsp.h, Main.cpp, test/rt_test.cpp.

Tests (real output): mm-rt-test ALL PASSED (incl. testBadOutputGuard, testNullTests); test:native 50/50 (run after cp5); typecheck clean; full npm test 2526 tests, 2525 pass, 0 fail, 1 skipped; npm run build ok.
Soak (soak-rt, 60 s each): 64 frames: 4 deadline misses, 0 callback overruns, cpu peak 71.27%; 256/512/1024: 0 misses. The 64-frame misses were not re-run; treat as unverified jitter, not proven clean.

Decisions: a track with no inserts holding NaN is only sanitised at the output stage (not muted); DC block is on for the real service and off under --test-hooks; counters nodeFaults/outputFaults are the notice surface (no UI yet).
Follow-ups: MX-1 should surface the counters; investigate 64-frame soak misses if they recur.
