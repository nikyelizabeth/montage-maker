# Task

Status: queued
Id: 4897-IN-timecode-sync
Release: 1.8.2
Lane: A
Agents: cursor,claude
Model: haiku
Size: small
Owns: src/shared/ingest/sync.ts, test/ingest-sync.test.ts, docs/help/video/sync.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/ingest-sync.test.ts; final full npm test and build
Depends: 4896-IN-metadata-organise
Output: validated commit SHA(s), test output, report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.2/SHARED-ACCEPTANCE-1.8.2.md
Journey stage: J4 dual-system sync; J1 camera sync. Covers: PW-4 (timecode sync).

## Goal
Timecode-based sync of clips and external audio using the shared timebase (drop-frame, rational rates), reusing the 1.8.1 multicam timecode sync where it exists; reports drift and unsupported/VFR/missing-TC cases.

## Numbered checkpoints
1. Audit (generic checkpoint 1) incl. 4855-MC-timecode-sync.
2. Implement. Done when sync tests cover sample/frame conversions, long-duration drift, VFR/unsupported timing reports, missing TC and undo/save/reopen; the harness aligns a generated slate fixture without an external workaround.
3. Validate, document, commit (generic checkpoint 3).
