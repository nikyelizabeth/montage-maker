# Task

Status: queued
Id: 4890-IX-AAF-licence-adapter
Release: 1.8.2
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: docs/DEPENDENCIES.md, docs/spec/pro-ingest-interchange.md, planning/roadmap/DEFERRED-FEATURES.md, src/shared/interchange/aaf.ts, test/interchange-aaf.test.ts
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/interchange-aaf.test.ts; final full npm test and build
Depends: 4884-IX-exchange-model
Output: validated commit SHA(s), test output, report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.2/SHARED-ACCEPTANCE-1.8.2.md
Journey stage: J4. Covers: PW-1 (AAF "where a licence-clean library allows").

## Goal
Decide AAF support by licence: find a library (verify exact version and official terms; MIT/BSD/Apache, or LGPL dynamically linked and replaceable; never GPL/AGPL) and build AAF import/export behind the exchange contract; otherwise defer. If no clean option, add a DEFERRED-FEATURES.md row (reason, unblock, owner decision) and keep the interface; the UI must not advertise AAF. If AAF is licensed but large, split import/export into bounded follow-up tasks (I03 estimates 15-25 tasks; do not compress).

## Numbered checkpoints
1. Licence research with evidence URL/version recorded (no legal conclusions). Done when the decision (adopt / defer) is written in DEPENDENCIES.md and the spec.
2. Implement or defer. Done when either licensed import/export fixture evidence covers the feature matrix, or a concrete deferral entry plus capability flag proves no unsupported AAF is advertised.
3. Validate, document, commit (generic checkpoint 3).
