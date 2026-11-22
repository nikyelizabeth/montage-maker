# Task

Status: queued
Id: 4863-PQ7-demo
Release: 1.8.1
Lane: A
Agents: cursor,claude
Model: haiku
Size: small
Owns: existing bundled demo manifest/assets, docs/help/video/whats-new.md, licence notices for generated demo assets
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership, queues outside activated task
Tests: npm run typecheck; targeted tests and concrete checks below; final full npm test and npm run build; native checks if touched
Depends: 4861-PQ4-help-tutorials
Output: validated checkpoint SHA(s), actual test output, journey evidence and report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.1/SHARED-ACCEPTANCE-1.8.1.md

## Goal
Small licence-clean generated demo opened as a copy from Help > What's new; show multiple sequences, compound, synchronized camera angles and timeline crop with retained recipes and real output.

## Numbered checkpoints
1. Audit only this slice's current code, contracts, previous release evidence and benchmark gaps; record exact touched symbols, relevant existing tests and retained requirements. Done when missing behavior and regression-only behavior are separated and the bounded path list is recorded.
2. Implement the compatible missing slice using existing architecture. Done when: Fresh-profile offline demo opens as copy, performs tutorial and saves/reopens without modifying bundled source; asset manifest includes hashes/licences/generation recipes; protected-copy test passes.
3. Verify, document and commit. Done when real targeted/typecheck and final full test/build outputs are quoted; applicable export comparisons, failure/recovery and real harness screenshots are inspected, help/tutorial/coverage and map are current, and validated work is committed.
