# FIX-QA-1.6.19b
Agent: Claude
Result: partial

## What
`native/audio-service/test/plugin_host_test.cpp` instrument section: replaced `slot.kill(); Sleep (100);` with a wait on the killed process (`waitPidExit (deadPid, 10000)`, as in FIX-QA-1.6.19 cp3) and added a diagnostic print of `slot.crashes` and the state when the crash check fails. Same assertions. No other `kill(); Sleep (` pattern exists in the file (the real-host section at ~line 80 uses `Sleep (300)` while blocks flow, then polls; it passed in every run, left unchanged).

## Evidence
- `npm run build:native`: built (all targets listed, no errors).
- `node --import ./test/ts-hooks.mjs --test test/native/pluginHostNative.test.ts` run 10 times: first run "ALL PASSED ... pass 1 fail 0"; runs 2-10 (dot reporter) each printed `.` (pass), exit 0.
- Full `npm run test:native`: exit 1 in 3 of 3 runs. pluginHostNative passed inside each ("ALL PASSED", instrument section "real time: blocks 299 exact 299"). The tool output is truncated in the middle and the end, so the failing item was not visible. A junit report of one full run listed 127 tests, 125 pass, 0 fail, 2 skipped, ending at pluginSlotService (perfService, pluginInstrumentNative, clap* absent), i.e. the run ends early without a recorded failure.
- The same files run in chunks all pass: audioService..deviceSession 62/62; asio..pluginSandbox 32 pass 1 skipped; group..pluginScan 22 pass 1 skipped; pluginInstrument + clap* 9/9.
- Not run: typecheck/full npm test (test-only C++ change).

## Not done
Checkpoint 2 second part (full test:native green twice) is NOT met. Follow-up: planning/queue/0600z2ca-FIX-QA-1.6.19c-test-native-full-run.md (runs before QA-1.6.19c). docs/FLAKY.md row updated (pluginHostNative part fixed, full-run exit 1 open).

Codex decision: did not weaken or skip any test to get green.
