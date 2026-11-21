# FIX-QA-1.6.19e: CLAP editor "shown" check diagnosable

Agent: Claude
Result: done

## What / why
`native/audio-service/test/clap_host_test.cpp` (test-side only, no product change): the "host reports the editor shown" check now waits up to 15 s (was 5 s) and, when it fails, prints one line:
`diag: editor show not confirmed: n=<seq> acked=<0|1> ackSeq=<..> ackStatus=<..> state=<..> elapsedMs=<..>`.
The CHECK itself is unchanged in meaning (acked, kAckApplied, kEdStateShown).

## Tests (real output)
- `npm run build:native`: built, `clap_host_test.cpp` compiled, mm-clap-host-test.exe linked.
- `node --import ./test/ts-hooks.mjs --test test/native/clapHostNative.test.ts` (alone, after build): `ALL PASSED`, tests 1, pass 1, fail 0.
- Not run: `npm run typecheck` (only a C++ test file changed).

## Checkpoint 2: three full `npm run test:native` runs (spec reporter to a file)
| Run | tests | pass | fail | cancelled | duration_ms |
|---|---|---|---|---|---|
| 1 | 128 | 126 | 0 | 0 | 53917 |
| 2 | 128 | 126 | 0 | 0 | 55299 |
| 3 | 128 | 126 | 0 | 0 | 67290 |

(2 skipped in each, as in earlier runs.) No run stalled, no `diag:` line appeared, so there was no "last started test" to record. Note: the spec reporter file under `%TEMP%` was not created (the npm script's own reporter flags take precedence); the console output was used for the counts.

## Outcome
The flake did not reproduce in 3 runs plus the single-file run. The diagnostics and wider wait are in place for the next occurrence. Nothing quarantined. See docs/FLAKY.md.

## Follow-ups
None required; if the diag line appears, the elapsedMs/ackStatus values decide between a slow host and a real fault.
