# Task

Status: queued
Model: sonnet
Agents: claude-opus,claude,cursor
Id: FIX-QA-1.6.19b
Release: 1.6.19
Lane: A
Size: small
Depends: QA-1.6.19b
Owns: native/audio-service/test/plugin_host_test.cpp, docs/FLAKY.md, planning/reports/FIX-QA-1.6.19b.md
Must-not-touch: stable checkout/data, runner files, native/audio-service/src (product code) unless a real product race is proven and reported
Tests: npm run build:native; npm run test:native (full, twice); node --import ./test/ts-hooks.mjs --test test/native/pluginHostNative.test.ts (repeat 10x)
Patent: none known

## Goal
QA-1.6.19b found `npm run test:native` still red: `plugin_host_test.cpp:555` "instrument crash detected, host restarted" fails in the full run (passes alone). Cause (see docs/FLAKY.md, QA-1.6.19b row): the instrument section at ~549-555 still does `slot.kill(); Sleep (100);` then `poll (2000, true)`; FIX-QA-1.6.19 cp3 only changed the effect-host and state/editor sections. Security-adjacent plugin-host isolation test: never quarantine or weaken.

## Checkpoints
1. Apply the same fix as cp3 to the instrument section: wait on the killed process handle (not a sleep) before `poll`; on failure print `slot.crashes` and the returned state. Search the whole file for any other `kill(); Sleep (` pattern and fix those too. Done when build:native + the single test pass.
2. Stability: run test/native/pluginHostNative.test.ts 10 times in a row and `npm run test:native` twice in full; quote the output. Done when all green. If a product (non-test) race appears, report it and fix it with a small test.
3. Update the docs/FLAKY.md row (QA-1.6.19b) to `fixed` with the evidence.

## Manager decisions
- Test-only change; checks keep their strength (same assertions, only the wait changes). Also while here: the journeys j1-stage4-footage MIDI-take check flaked once under load (FLAKY.md); only widen/retry it if it recurs, not in this task.
