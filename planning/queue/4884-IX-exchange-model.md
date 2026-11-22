# Task

Status: queued
Id: 4884-IX-exchange-model
Release: 1.8.2
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: src/shared/interchange/, test/interchange-model.test.ts, docs/spec/pro-ingest-interchange.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/interchange-model.test.ts; test/timebase.test.ts, test/projectFile.test.ts stay green; final full npm test and build
Depends: 4883-IX-contract-audit
Output: validated commit SHA(s), test output, report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.2/SHARED-ACCEPTANCE-1.8.2.md
Journey stage: J4 edit/deliver/archive. Covers: PW-1.

## Goal
Thin normalized interchange adapter contracts over the existing project model: rational frame/sample timing, stable IDs, media refs, nested sequences/multicam, markers, transitions, speed, audio levels, basic effect and colour mappings. Define import/export report entries including unsupported and approximate mappings; preserve unknown source payload where safe. No project-format replacement.

## Numbered checkpoints
1. Audit (generic checkpoint 1).
2. Implement. Done when test/interchange-model.test.ts covers rational/drop-frame boundaries, stable IDs, loss reports, unknown fields and bounded inputs; existing timebase/project tests remain green.
3. Validate, document, commit (generic checkpoint 3).
