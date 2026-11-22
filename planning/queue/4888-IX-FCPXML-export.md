# Task

Status: queued
Id: 4888-IX-FCPXML-export
Release: 1.8.2
Lane: A
Agents: cursor,claude
Model: haiku
Size: small
Owns: src/shared/interchange/fcpxml.ts, test/interchange-fcpxml.test.ts, docs/help/video/interchange.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/interchange-fcpxml.test.ts; final full npm test and build
Depends: 4887-IX-FCPXML-import
Output: validated commit SHA(s), test output, report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.2/SHARED-ACCEPTANCE-1.8.2.md
Journey stage: J4. Covers: PW-1.

## Goal
FCPXML export with schema-valid output and an export report for every unsupported/approximate mapping.

## Numbered checkpoints
1. Audit (generic checkpoint 1).
2. Implement. Done when import-export-import semantic comparison and schema fixtures pass; cuts/transitions/speed/multicam/markers/levels/basic effects are each preserved or explicitly reported.
3. Validate, document, commit (generic checkpoint 3).
