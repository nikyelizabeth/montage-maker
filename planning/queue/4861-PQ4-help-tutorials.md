# Task

Status: queued
Id: 4861-PQ4-help-tutorials
Release: 1.8.1
Lane: A
Agents: cursor,claude
Model: haiku
Size: small
Owns: docs/help/video/, docs/help/tutorials/, docs/help/COVERAGE.md, src/renderer/ existing contextual help routing
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership, queues outside activated task
Tests: npm run typecheck; targeted tests and concrete checks below; final full npm test and npm run build; native checks if touched
Depends: 4859-CC8-frame-crop; 4852-TL-E4-rows; 4853-TL-E6-E7-residual; 4865-TL-picture-lock-compare; 4866-TL-storyboard-mode
Output: validated checkpoint SHA(s), actual test output, journey evidence and report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.1/SHARED-ACCEPTANCE-1.8.1.md

## Goal
Integrate skippable onboarding and offline F1/?/command-search help for all changed features; J4 multicam/timeline edit tutorial using generated fixtures and truthful limits; contextual links and release notes. Feature tasks already ship their own pages; this task closes journey coverage.

## Numbered checkpoints
1. Audit only this slice's current code, contracts, previous release evidence and benchmark gaps; record exact touched symbols, relevant existing tests and retained requirements. Done when missing behavior and regression-only behavior are separated and the bounded path list is recorded.
2. Implement the compatible missing slice using existing architecture. Done when: Offline protected-profile help works without network; link/coverage check has zero newly missing pages; tutorial run saves/closes/reopens sequences/compounds/synced angles/capture and exports; real inspected harness shots match behavior.
3. Verify, document and commit. Done when real targeted/typecheck and final full test/build outputs are quoted; applicable export comparisons, failure/recovery and real harness screenshots are inspected, help/tutorial/coverage and map are current, and validated work is committed.
