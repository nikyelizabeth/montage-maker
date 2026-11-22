# Task

Status: queued
Id: 4895-IN-offload-eject-report
Release: 1.8.2
Lane: A
Agents: cursor,claude
Model: sonnet
Size: medium
Owns: src/main/ingest/offload.ts, src/renderer/src/components/ingest/, test/ingest-offload.test.ts, docs/help/video/ingest.md, docs/help/COVERAGE.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/ingest-offload.test.ts; harness check via planning/hw.ps1; final full npm test and build
Depends: 4894-IN-offload-copy
Output: validated commit SHA(s), screenshots, report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.2/SHARED-ACCEPTANCE-1.8.2.md
Journey stage: J4 ingest. Covers: PW-4 (safe eject only after verify, ingest report). Platform fit: Reuses shared dialogs/progress/jobs UI and command registry; Registers File > Ingest card (Ctrl K); Specialised: ingest report view; New shared pattern: no.

## Goal
Offload UI (source card, destinations, hash algorithm, progress), safe-eject offered only after every destination is verified, and an ingest report (files, hashes, destinations, result, timestamps) saved with the offload and shown in the UI.

## Numbered checkpoints
1. Audit (generic checkpoint 1).
2. Implement. Done when a real hardware-locked harness run verifies success and corrupt/cancel refusal; platform eject adapter tests cover busy/failed/unsupported OS behaviour; screenshots of verified vs failed report inspected in all themes; Windows/macOS/Linux gaps labelled.
3. Validate, document, commit (generic checkpoint 3).
