# Task

Status: queued
Id: 4885-IX-OTIO-import
Release: 1.8.2
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: src/shared/interchange/otio.ts, test/interchange-otio.test.ts, docs/help/video/interchange.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/interchange-otio.test.ts; final full npm test and build
Depends: 4884-IX-exchange-model
Output: validated commit SHA(s), test output, report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.2/SHARED-ACCEPTANCE-1.8.2.md
Journey stage: J4. Covers: PW-1.

## Goal
Bounded OpenTimelineIO import (own parser or a licence-checked adapter recorded in DEPENDENCIES): validate schema/version/paths without fetching network media or resolving files outside explicitly granted roots. Map cuts, tracks, transitions, speed, multicam, markers, levels and supported effects; report every unsupported item; original file untouched. Stage an import preview before committing through existing commands.

## Numbered checkpoints
1. Audit (generic checkpoint 1); decide parser vs library with licence evidence.
2. Implement. Done when OTIO tests compare expected timeline and loss report for complete, unsupported, malicious (path traversal, huge nesting, remote URLs) and truncated fixtures; a cancelled/failed import leaves the project hash unchanged.
3. Validate, document, commit (generic checkpoint 3).
