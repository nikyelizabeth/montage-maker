# Task

Status: queued
Id: 4886-IX-OTIO-export
Release: 1.8.2
Lane: A
Agents: cursor,claude
Model: haiku
Size: small
Owns: src/shared/interchange/otio.ts, test/interchange-otio.test.ts, docs/help/video/interchange.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/interchange-otio.test.ts; final full npm test and build
Depends: 4885-IX-OTIO-import
Output: validated commit SHA(s), test output, report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.2/SHARED-ACCEPTANCE-1.8.2.md
Journey stage: J4. Covers: PW-1.

## Goal
OTIO export from the exchange model with an export report listing every unsupported/approximate mapping. Originals and project unchanged.

## Numbered checkpoints
1. Audit (generic checkpoint 1).
2. Implement. Done when round-trip semantic fixture assertions cover cuts/transitions/speed/multicam/markers/levels/effects, original project/media hashes are unchanged, and a cancelled export leaves no misleading completed artifact.
3. Validate, document, commit (generic checkpoint 3).
