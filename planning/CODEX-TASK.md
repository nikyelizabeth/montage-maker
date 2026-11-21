## STATE (updated 2026-11-20 by Claude)
Last commit: see git log (FIX-QA-1.6.19c)
Done: cp1 (cause named), cp2 partial (CLAP editor test fixed; full run green once, stalled once), cp3 FLAKY.md
Next action: FIX-QA-1.6.19d (queue/0600z2cb) finds the file that stalls at 129/148 in the full run.
Failing: full test:native 2nd run stalled (no failure printed)
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Agents: claude-opus,claude,cursor
Id: FIX-QA-1.6.19c
Release: 1.6.19
Lane: A
Size: small
Depends: FIX-QA-1.6.19b
Owns: native/audio-service/test/, test/native/, docs/FLAKY.md, planning/reports/FIX-QA-1.6.19c.md
Must-not-touch: stable checkout/data, runner files, native/audio-service/src unless a real product race is proven and reported
Tests: npm run test:native (full, twice); each test/native file alone
Patent: none known

## Goal
After FIX-QA-1.6.19b, `npm run test:native` (full) still exits 1 (3 of 3 runs) although `pluginHostNative` now passes 10/10 alone and in the full run, and every file passes when run in 3 chunks (62 + 32 + 22 + 9 tests, 0 fail). The full-run output is cut by the tool in the middle and again at the end (ends inside pluginInstrumentNative "cycle 1"), and a junit report written for one full run listed only 127 tests / 0 fail ending at pluginSlotService, so the run appears to end early without a recorded failure. Find which file/process fails only in the full (parallel) run.

## Checkpoints
1. Run the full list with `--test-concurrency=1` (add via `npm run test:native -- --test-concurrency=1`) and with the default; note which files never report (missing from the junit XML: perfService, pluginInstrumentNative, clap*) and the exit cause. Done when the failing file/test or the abnormal termination is named with real output.
2. Fix it test-side (wait on events, not sleeps; same assertions) or, if a product race, fix with a small test. Done when the full run is green twice.
3. Update docs/FLAKY.md.

## Manager decisions
- Never quarantine or weaken plugin-host / crash-isolation tests.
