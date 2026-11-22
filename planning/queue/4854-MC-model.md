# Task

Status: queued
Id: 4854-MC-model
Release: 1.8.1
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: src/shared/montage/model.ts, src/shared/montage/migrate.ts, src/shared/oplayer/, test/ multicam model fixtures
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership, queues outside activated task
Tests: npm run typecheck; targeted tests and concrete checks below; final full npm test and npm run build; native checks if touched
Depends: 4846-TL-sequence-model; 4850-TL-compound-render
Output: validated checkpoint SHA(s), actual test output, journey evidence and report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.1/SHARED-ACCEPTANCE-1.8.1.md

## Goal
Add multicam group/angle references, reference audio choice, source offsets, switch events and stable ids inside the current sequence model. No fixed angle count; measured resource admission and virtualized view, retain original sources and metadata.

## Numbered checkpoints
1. Audit only this slice's current code, contracts, previous release evidence and benchmark gaps; record exact touched symbols, relevant existing tests and retained requirements. Done when missing behavior and regression-only behavior are separated and the bounded path list is recorded.
2. Implement the compatible missing slice using existing architecture. Done when: Generated 1/2/9/32-angle fixtures serialize/undo losslessly; unknown fields/newer-format/atomic migration tests pass; absent angle/offline source gets explicit state without silently substituting another source.
3. Verify, document and commit. Done when real targeted/typecheck and final full test/build outputs are quoted; applicable export comparisons, failure/recovery and real harness screenshots are inspected, help/tutorial/coverage and map are current, and validated work is committed.
