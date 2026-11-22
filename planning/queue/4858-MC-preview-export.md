# Task

Status: queued
Id: 4858-MC-preview-export
Release: 1.8.1
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: src/shared/ multicam render resolution, src/renderer/src/preview/, src/main/render.ts existing plan integration, test/ multicam parity and cache fixtures
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership, queues outside activated task
Tests: npm run typecheck; targeted tests and concrete checks below; final full npm test and npm run build; native checks if touched
Depends: 4857-MC-angle-switch; 4850-TL-compound-render
Output: validated checkpoint SHA(s), actual test output, journey evidence and report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.1/SHARED-ACCEPTANCE-1.8.1.md

## Goal
Integrate switch events/offsets/audio routing into existing shared render plan and pipeline; child edits invalidate compounds/caches, full quality export uses originals and preview may use proxies. No fixed angle count or engine replacement.

## Numbered checkpoints
1. Audit only this slice's current code, contracts, previous release evidence and benchmark gaps; record exact touched symbols, relevant existing tests and retained requirements. Done when missing behavior and regression-only behavior are separated and the bounded path list is recorded.
2. Implement the compatible missing slice using existing architecture. Done when: Actual Preview/export decoded frames at every angle cut agree within ARCH-3 tolerance; audio null/sync drift checks pass at rational fps; missing media/cancel/low resources/restart/relock tested; encrypted protected derivatives and profile isolation scan pass.
3. Verify, document and commit. Done when real targeted/typecheck and final full test/build outputs are quoted; applicable export comparisons, failure/recovery and real harness screenshots are inspected, help/tutorial/coverage and map are current, and validated work is committed.
