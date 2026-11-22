# Task

Status: queued
Id: 4889-IX-EDL-adapter
Release: 1.8.2
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: src/shared/interchange/edl.ts, test/interchange-edl.test.ts, docs/help/video/interchange.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/interchange-edl.test.ts; final full npm test and build
Depends: 4884-IX-exchange-model
Output: validated commit SHA(s), test output, report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.2/SHARED-ACCEPTANCE-1.8.2.md
Journey stage: J4. Covers: PW-1.

## Goal
CMX3600 EDL import and export (cuts, dissolves/wipes where representable, speed M2 events, reel names, comments/locators) with explicit loss reports.

## Numbered checkpoints
1. Audit (generic checkpoint 1).
2. Implement. Done when EDL fixtures cover 23.976/24/25/29.97 drop-frame, reel collisions, unsupported constructs, invalid labels and round-trip expected losses; originals preserved.
3. Validate, document, commit (generic checkpoint 3).
