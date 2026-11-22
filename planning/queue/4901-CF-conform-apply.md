# Task

Status: queued
Id: 4901-CF-conform-apply
Release: 1.8.2
Lane: A
Agents: cursor,claude
Model: sonnet
Size: medium
Owns: src/main/ingest/conform.ts, src/renderer/src/components/ingest/, test/conform.test.ts, docs/help/video/conform.md, docs/help/COVERAGE.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/conform.test.ts; harness check via planning/hw.ps1; final full npm test and build
Depends: 4900-CF-conform-match
Output: validated commit SHA(s), screenshots, report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.2/SHARED-ACCEPTANCE-1.8.2.md
Journey stage: J4 finish/deliver. Covers: PF2-3. Platform fit: Reuses relink dialog, command registry, jobs, shared lists; Registers Media > Conform to originals (Ctrl K); New shared pattern: no.

## Goal
Apply an accepted conform: relink to originals keeping source timecode, frame rates, speed, effects, colour and editorial decisions, as one undoable operation; mismatch report; works on projects imported through interchange; unsupported/extreme resolutions refused honestly.

## Numbered checkpoints
1. Audit (generic checkpoint 1).
2. Implement. Done when save-close-reopen, undo/redo, injected-failure and restore tests keep semantic edit hashes; an actual original-media export passes frame/audio comparison; harness screenshots of proposed conform and mismatch report are inspected in all themes.
3. Validate, document, commit (generic checkpoint 3).
