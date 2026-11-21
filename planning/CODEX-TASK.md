# Task

Status: done
Model: sonnet
Agents: claude-opus,claude,cursor
Id: FIX-QA-1.6.19d
Release: 1.6.19
Lane: A
Size: small
Depends: FIX-QA-1.6.19c
Owns: native/audio-service/test/, test/native/, docs/FLAKY.md, planning/reports/FIX-QA-1.6.19d.md
Must-not-touch: stable checkout/data, runner files, native/audio-service/src unless a real product race is proven and reported
Tests: full test:native twice (quiet reporter, see below)
Patent: none known

## Goal
FIX-QA-1.6.19c found: (1) the earlier "exit 1" was the CLAP editor flake (clap_host_test.cpp show/move checks) hidden because the tool truncates the failure summary at the end of the long spec output; use `node --import ./test/ts-hooks.mjs --test --test-timeout=60000 --test-reporter=dot <25 files>` (reporter flag BEFORE the files) to see failures. (2) After the test-side CLAP editor fix, full run 1 was green (148 tests), full run 2 stalled at 129/148 for 10 min (no per-test 60 s timeout fired) and was killed. Find which file hangs.

## Checkpoints
1. Run the full list with `--test-reporter=spec --test-reporter-destination=<file under %TEMP%>` or per-file in order (clapScanNative, clapHostNative, clapSlotService, pluginInstrumentNative last) to name the stalled file/test; if it stalls again, list child processes (mm-plugin-host / test exes) and report. Done when named with real output.
2. Fix test-side (bounded waits, child kill on timeout) or prove a product race with a small test. Done when 2 consecutive full runs are green.
3. Update docs/FLAKY.md.

## Manager decisions
- Never quarantine or weaken plugin-host / crash-isolation tests. The CLAP editor "shown" report can lag (216 vs 239 height) and the child can appear late under load; the test now waits for stable rect + visible child.

## Manager time-box (2026-11-21 01:16 UTC)
Spend at most ~60 min. If the hanging file is not found by then: record what you found in docs/FLAKY.md, queue a follow-up `planning/queue/0700a0-FIX-native-full-run-hang.md` (Status: ready, Release: 1.6.20, Overlap-ok: yes) for the root cause, and finish with Result: done (the 1.6.19 gate will use a concurrency-1/chunked native run per manager decision). Never quarantine.
