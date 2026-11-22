# Task

Status: queued
Id: 4865-TL-picture-lock-compare
Release: 1.8.1
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: src/shared/oplayer/ lock ops, src/shared/montage/ compare diff module (new file), src/renderer/src/components/ timeline lock and compare view, docs/help/video/picture-lock-compare.md, test/ picture-lock and compare fixtures
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership, queues outside activated task
Tests: npm run typecheck; targeted tests and concrete checks below; final full npm test and npm run build; native checks if touched
Depends: 4847-TL-sequence-tabs; 4844-TL-frame-model
Output: validated checkpoint SHA(s), actual test output, journey evidence and report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.1/SHARED-ACCEPTANCE-1.8.1.md

## Goal
Owner request 2026-11-12 19:18 PT (video editor gaps). Picture lock: lock frame ranges of a sequence's picture so later edits there are refused until explicitly unlocked (undoable). Timeline compare: diff two versions of the same sequence (added, removed, moved, trimmed clip ranges in frames) as a read-only view. Pairs with project branching later; this task uses the existing project version/snapshot data only.

## Numbered checkpoints
1. Audit only this slice's current code, contracts, previous release evidence and benchmark gaps; record exact touched symbols, relevant existing tests and retained requirements. Audit the existing version/snapshot store (src/shared/snapshotTypes.ts and the shipped history/version code) and the frame model from 4844. Done when missing behavior and regression-only behavior are separated and the bounded path list is recorded. If no shipped version store exists to compare against, this task waits (Result: waiting) and names the missing dependency; it must not build a second version store.
2. Implement the compatible missing slice using existing architecture. Done when: an edit inside a locked frame range is refused with an explicit message and changes nothing; lock and unlock are undoable ops; diff fixtures (insert, delete, move, trim, identical versions) produce exact frame ranges; compare never mutates either version; save-close-reopen keeps locks; locked/hidden/protected content stays invisible in compare.
3. Verify, document and commit. Done when real targeted/typecheck and final full test/build outputs are quoted; applicable export comparisons, failure/recovery and real harness screenshots are inspected, help/tutorial/coverage and map are current, and validated work is committed.
