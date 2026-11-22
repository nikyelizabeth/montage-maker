# Task

Status: queued
Id: 4855-MC-timecode-sync
Release: 1.8.1
Lane: A
Agents: cursor,claude
Model: haiku
Size: small
Owns: src/shared/ multicam sync operations and timebase adapters, test/ timecode fixtures, docs/help/video/multicam-sync.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership, queues outside activated task
Tests: npm run typecheck; targeted tests and concrete checks below; final full npm test and npm run build; native checks if touched
Depends: 4854-MC-model
Output: validated checkpoint SHA(s), actual test output, journey evidence and report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.1/SHARED-ACCEPTANCE-1.8.1.md

## Goal
Synchronize angles by source timecode using timebase; retain reel/timecode/hash metadata, validate compatible rates/drop-frame/day-wrap, handle offsets/negative starts and missing timecode with explicit manual adjustment. Reuse ingest metadata; no new ingest engine.

## Numbered checkpoints
1. Audit only this slice's current code, contracts, previous release evidence and benchmark gaps; record exact touched symbols, relevant existing tests and retained requirements. Done when missing behavior and regression-only behavior are separated and the bounded path list is recorded.
2. Implement the compatible missing slice using existing architecture. Done when: Known-offset rational-fps, drop-frame, day-wrap and mismatched/missing metadata fixtures match expected frame offsets; invalid sync is refused/reviewed, sync apply one undo step, source unchanged.
3. Verify, document and commit. Done when real targeted/typecheck and final full test/build outputs are quoted; applicable export comparisons, failure/recovery and real harness screenshots are inspected, help/tutorial/coverage and map are current, and validated work is committed.
