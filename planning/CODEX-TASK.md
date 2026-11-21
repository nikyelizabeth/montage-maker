# Task

Status: done
Model: sonnet
Agents: claude-opus,claude,cursor
Id: QA-1.6.19c
Release: 1.6.19
Lane: A
Size: medium
Depends: FIX-QA-1.6.19b, FIX-QA-1.6.19c, FIX-QA-1.6.19d
Owns: planning/reports/QA-1.6.19c.md, docs/FLAKY.md, fixes only via new numbered tasks
Must-not-touch: stable checkout/data, runner files
Tests: npm run typecheck; npm run build:native; npm run test:native; npm run health:check; npm test
Patent: none known

## Goal
Re-run the gate items QA-1.6.19b left open (see planning/reports/QA-1.6.19b.md): full `test:native` green, then close the remaining gaps it listed. `Result: done` only with no critical/high open; then PREP-1.6.19 may run.

## Checkpoints
1. `npm run test:native` green in a full run (quote the counts), plus typecheck, health:check, full npm test. Done when quoted.
2. Protected-profile colour: add one behavioural test (not a source regex) that applies a LUT to a protected clip and asserts the staging dir is emptied and no plaintext path remains in the derived record; run it. Done when it passes. If it needs a product change, report it.
3. Record the colour preview/export parity tolerance (mean 2.7, max 225, 7200 pixels over 8 on the grade case) in HANDOFF as a known tolerance and confirm the outliers are edge/quantisation pixels (inspect planning/app/shots/h1-colour-parity-grade-*.png). Run planning/app/checks/colour-k5-inspector.mjs at 1366x768 in gray, pink, studio and hardware themes if the check accepts a theme; otherwise list as untested.
4. qa-engineer (Sonnet) final review of the result; copy it into the report.

## Manager decisions
- QA-1.6.19b already passed: typecheck, npm test (6410/6400/0), build, audit:release, bench:budgets, health:check, journeys (on rerun), qa:ui PR matrix (731, 0 fail), colour harness checks. Do not redo those unless code changed.

## Manager decision (2026-11-21 01:16 UTC): native gate
Run `npm run test:native` once in full (dot reporter, reporter flag before files). If the full parallel run hangs or fails ONLY on a known flake (CLAP editor / plugin_host timing, recorded in docs/FLAKY.md) while every file passes when run with `--test-concurrency=1` or in chunks, the native gate PASSES for 1.6.19 on the concurrency-1/chunked run (quote it). Do not quarantine anything. A real product failure (a test that fails alone) is still HIGH.
