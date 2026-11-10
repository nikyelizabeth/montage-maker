# CODEX-REPORT: NATIVE-rt-thread-priority-and-stall-fix

Agent: claude-opus
Result: done. Full text: planning/reports/NATIVE-rt-thread-priority-and-stall-fix.md

- Journey status: no journey stage touched (native service + test pacer only).
- MMCSS Pro Audio high (TIME_CRITICAL fallback), timeBeginPeriod(1), 128 MB working-set floor, 10.4 MB engine buffers prefaulted + locked, worst-8 stall recorder; soak pacer blocks instead of spinning (spin min(2 ms, period/4)).
- 1 h @128: 0 misses / 0 overruns (was 46 / 6) — bar met. 1 h @64 quiet PC: 202 / 0 (was 466 / 44) — target <= 10 not met; every miss is pacer wake latency (late start 1.1-4.2 ms), engine <= 87 us of 1333 us.
- soak:rt x3: 64f 5/2/16, 256/512/1024 0; tracks 64@256 and 32@128: 0 misses, 0 overruns (were 4/3 and 1/1).
- test:rt ALL PASSED; typecheck ok; npm test 3076/3078 pass, 1 fail = polySynthNative mtime guard (stale-mtime artefact, mm_synth_test does not build Main.cpp), 1 skipped; test:native 70/71 then the failing file re-run 5/5 (flaky WASAPI device listing).
- Follow-up: planning/queue/3462fb-NATIVE-rt-64frame-real-device-and-pacer.md. Manager: delete planning/QUIET.
