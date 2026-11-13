# Task

Status: done
Model: sonnet
Agents: claude
Id: FIX-rt-test-perf-timing-flake
Release: 1.6.10 (release blocker, manager 2026-11-12 16:40)
Lane: A
Size: small
Depends: none
Owns: native/audio-service/test/rt_test.cpp (perf timing test only)
Must-not-touch: engine sources, every other test

## Goal
R-1.6.10 attempt 3 stopped at npm test (planning/logs/npm-test-1.6.10-20261112-162840.log: 4189 pass / 1 fail). The only failure is a TIMING bound in rt_test.cpp:2331 "perf timing ... timing overhead under 15 % of the render": 0 workers +4.9 % (ok), 3 workers +31.5 % (fail). Same output, so this is noise from a loaded PC (other lanes building/testing) with multicore wake-up jitter, not a bug.
Make the check robust without hiding a real regression:
- measure each mode several times (e.g. 5) and compare the MINIMUM (or median) busy time on vs off;
- keep the strict bound for 0 workers; for N workers use the same statistic with a bound that tolerates scheduling jitter (justify the number in a comment, e.g. 25 % on the min), and print the measured values;
- the output-identity assertion stays exact.
Run `npm run build:native` + `npm run test:native` 3 times in a row (all pass), then `npm test`. Commit "1.6.10 release: FIX-rt-test-perf-timing-flake ... (Claude)". Report planning/reports/FIX-rt-test-perf-timing-flake.md, Status: done.
