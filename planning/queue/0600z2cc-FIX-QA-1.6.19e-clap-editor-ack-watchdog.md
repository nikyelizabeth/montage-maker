# Task

Status: queued
Model: sonnet
Agents: claude-opus,claude,cursor
Id: FIX-QA-1.6.19e
Release: 1.6.19
Lane: A
Size: small
Depends: QA-1.6.19c
Owns: native/audio-service/test/clap_host_test.cpp, test/native/*.test.ts, docs/FLAKY.md, planning/reports/FIX-QA-1.6.19e.md
Must-not-touch: stable checkout/data, runner files, product code (test-side only unless a real product fault is shown)
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/native/clapHostNative.test.ts; npm run test:native
Patent: none known

## Goal
The CLAP editor check `clap_host_test.cpp:376` "host reports the editor shown" still flakes in a full parallel `test:native`, and one such run went silent after the sandbox test. Make it diagnosable and stable (not required for PREP-1.6.19).

## Checkpoints
1. On failure at line 376 print `ackStatus`, `state`, `ackSeq`/`n` and elapsed ms; widen `waitAck` to 15 s. Done when clapHostNative passes alone and the failure text is informative.
2. Add a per-file watchdog note: run the full `npm run test:native` with `--test-reporter=spec --test-reporter-destination=<file>` three times; if a run stalls, record which test was last started. Done when 3 runs are quoted in the report.
3. Record outcome in docs/FLAKY.md. Do not quarantine.

## Manager decisions
- Native gate for 1.6.19 passed on the `--test-concurrency=1` run (manager decision 2026-11-21); this task is hardening only.
