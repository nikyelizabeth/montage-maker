# Task

Status: queued
Id: 4904-IX-help-demo-i18n
Release: 1.8.2
Lane: A
Agents: cursor,claude
Model: haiku
Size: small
Owns: docs/help/, docs/journeys/, src/renderer/src/i18n/, resources/demo/, test/ingest-help.test.ts
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/ingest-help.test.ts; help coverage tests; final full npm test and build
Depends: 4891-IX-exchange-UI; 4895-IN-offload-eject-report; 4898-IN-waveform-recorder-sync; 4901-CF-conform-apply
Output: validated commit SHA(s), screenshots, report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.2/SHARED-ACCEPTANCE-1.8.2.md
Journey stage: J4 ingest/sync/conform/deliver. Covers: PQ-3, PQ-4, PQ-7, HD-1, HD-2.

## Goal
Final help pages, tutorials (ingest + sync, interchange round trip, offline-to-online conform) using the shipped demo project, i18n strings (pseudo-locale), COVERAGE.md entries. No AAF claim unless 4890 shipped it; no extreme-resolution claim.

## Numbered checkpoints
1. Audit (generic checkpoint 1): list user-visible strings/pages missing.
2. Write. Done when help link/coverage tests pass; real harness screenshots match the release in all themes; pseudo-locale, 100/150/200% DPI and keyboard checks pass; tutorials complete using the shipped demo.
3. Validate, document, commit (generic checkpoint 3).
