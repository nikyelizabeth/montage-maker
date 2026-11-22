# Task

Status: queued
Id: 4856-MC-audio-sync
Release: 1.8.1
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: src/shared/ analysis references and sync result model, src/main/ existing analysis jobs, test/ audio alignment fixtures, docs/help/video/multicam-sync.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership, queues outside activated task
Tests: npm run typecheck; targeted tests and concrete checks below; final full npm test and npm run build; native checks if touched
Depends: 4854-MC-model
Output: validated checkpoint SHA(s), actual test output, journey evidence and report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.1/SHARED-ACCEPTANCE-1.8.1.md

## Goal
Sync by audio with existing analysis cache/jobs, offline CPU path, bounded cancellable worker execution, confidence and manual adjustment before one undoable application; no audio callback work and no mandatory cloud/model download.

## Numbered checkpoints
1. Audit only this slice's current code, contracts, previous release evidence and benchmark gaps; record exact touched symbols, relevant existing tests and retained requirements. Done when missing behavior and regression-only behavior are separated and the bounded path list is recorded.
2. Implement the compatible missing slice using existing architecture. Done when: Generated known-offset/noisy/silent/ambiguous/drift fixtures meet declared sample/frame tolerance; low confidence never silently applies; cancel/retry/relock rejects late results; protected analysis encrypted per profile, no cross-profile cache reuse.
3. Verify, document and commit. Done when real targeted/typecheck and final full test/build outputs are quoted; applicable export comparisons, failure/recovery and real harness screenshots are inspected, help/tutorial/coverage and map are current, and validated work is committed.
