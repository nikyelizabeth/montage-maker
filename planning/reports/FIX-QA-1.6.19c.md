# FIX-QA-1.6.19c report
Agent: Claude
Result: partial

## Findings
- The "full run exits 1, ends mid-output, no junit" symptom: the failing run's summary is cut off by the tool's output truncation. With the quiet reporter (`--test-reporter=dot` placed BEFORE the file list) the failure is visible: the CLAP editor test, `native/audio-service/test/clap_host_test.cpp` ("child window embedded and visible", "moved; size held"). Run with `--test-concurrency=1` also exit 1 (junit/spec destination files were never written; process output cut).
- Chunks of the list pass (13 files; 9 files; 12 files: 0 fail), and a first quiet full run was green (148 dots, exit 0) before any change.
- Root cause (test-side): the host acks "shown" before the plugin child is attached/visible (ClapEditor attaches from a 30 ms timer), and the "shown" rect can predate the final frame height (336x216 then 239). The test used `Sleep(300)` and a baseline `h0` from that stale report.

## Change (commit below)
`native/audio-service/test/clap_host_test.cpp`: after show, wait (max 8 s) until the rect is unchanged for 4 reads and the plugin child exists and is visible; after move, wait (max 5 s) for the reported position; "size held" now compares the width to the shown width, rejects the requested 500x300 and requires the height to equal the real `GetWindowRect` height. All other assertions unchanged.

## Tests (real output)
- Before fix, quiet full runs: 3 runs, 3 failed on the CLAP editor checks (cp 382/399/395 variants).
- After fix: full quiet run 1: 148 tests, exit 0 (7 dot rows, no X). Full run 2: stalled at 129/148 for 10 min (no failure printed, per-test 60 s timeout did not fire), stopped by me. Not green twice -> partial.
- Stalled file not identified (output is dots only).

## Follow-up
planning/queue/0600z2cb-FIX-QA-1.6.19d-native-full-run-stall.md. FLAKY.md updated.
