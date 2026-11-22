# Task

Status: queued
Id: 4905-IX-journey-benchmarks
Release: 1.8.2
Lane: A
Agents: cursor,claude
Model: haiku
Size: small
Owns: docs/journeys/, docs/benchmarks/real-world/, planning/app/checks/ingest-interchange.mjs, test/ingest-journey.test.ts
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership
Tests: npm run typecheck; npm run journeys; named harness check via planning/hw.ps1 (the file carries the '// check:' tag line); final full npm test and build
Depends: 4904-IX-help-demo-i18n; 4902-IN-media-readiness; 4903-IX-debt-flags
Output: validated commit SHA(s), journey results, report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.2/SHARED-ACCEPTANCE-1.8.2.md
Journey stage: J4 (all newly possible stages). Covers: T03, WJ, QB, PQ-9.

## Goal
Journey + benchmark evidence for ingest, sync, interchange and conform: stage/latency/crash/hash results, compared with the previous run; every newly possible stage passes; no passing stage regresses.

## Numbered checkpoints
1. Audit (generic checkpoint 1).
2. Add check + journey entries. Done when npm run journeys and the named harness check produce stage/latency/crash/hash results, budgets compare against the measured previous run, and no regression appears.
3. Validate, document, commit (generic checkpoint 3).
