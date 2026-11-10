# QB-seek-loop-soak-gap

Agent: Claude
Result: done

## What / why
Closed the seek/loop coverage gap skipped in 3462d. Added test mode `mm-rt-test seekloop <s> <frames>` (`seekLoopSoak` in native/audio-service/test/rt_test.cpp, test code only; no engine source touched) and script `npm run soak:rt:seekloop`.
- Loop boundary accuracy: clicks on first, 778th and last sample of a 239 877-sample loop (no block size aligns), checked at every pass.
- Paced soak: half plain 5 s loop, half loop + locate every 20 ms. Uses the existing pacer and stall attribution (3462f).

## Results (quiet PC: planning/QUIET + LANE-B-IDLE present before runs; 48 kHz, 16 tracks)
| Buffer | Duration | Boundary check | Misses loop / seek | Seeks (refused) | Overruns | CPU avg/peak | Late cmds |
|---|---|---|---|---|---|---|---|
| 128 | 600 s | 362 clicks, 0 wrong | 0 / 0 | 14 449 (0) | 0 | 1.99 % / 21.40 % | 0 |
| 64 | 600 s | 362 clicks, 0 wrong | 0 / 0 | 14 539 (0) | 0 | 2.02 % / 42.97 % | 0 |

Worst stalls were phase *schedule* (late start 1.08-1.6 ms, busy <= 54 us), none crossed the deadline.
`npm run test:rt`: ALL PASSED (verbatim last line).

Test bug found on the way: first version used `play(N)` as a timeline position; it is an output-sample delay. Fixed (locate then play).

Docs: docs/benchmarks/pro-readiness-1.6.9.md (new section), planning/roadmap/PRO-READINESS-CHECKLIST.md (R2 row). Still open there: long real recordings, plugin-heavy sessions (1.6.10), low-buffer tests on real interfaces, documented failure/recovery. Not tested: seek/loop on a real device, with inserts/plugins.

## Manager: delete
- `planning/QUIET` — Bash `mv` into planning/_to_delete/ was refused in this session. Lane B stays idle until it is moved.

## Follow-ups
None needed.
