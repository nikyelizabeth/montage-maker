# Task

Status: queued
Id: 4864-QB-video-T03
Release: 1.8.1
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: docs/benchmarks/real-world/video-1.8.1.*, docs/journeys/J4*, existing benchmark/journey harness fixtures, planning/app/checks/ timeline checks
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership, queues outside activated task
Tests: npm run typecheck; targeted tests and concrete checks below; final full npm test and npm run build; native checks if touched
Depends: 4860-TL-debt-flags; 4862-PQ3-i18n; 4863-PQ7-demo; 4865-TL-picture-lock-compare; 4866-TL-storyboard-mode
Output: validated checkpoint SHA(s), actual test output, journey evidence and report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.1/SHARED-ACCEPTANCE-1.8.1.md

## Goal
Run internal Video benchmark vs installed DaVinci Resolve (edit/colour/export) with same generated fixture/settings/hardware and versions; no install/accounts/purchases, missing reference is labelled partial. T03 covers cross-studio sequence switches, update/rollback and soak; reuse existing colour transforms (I04).

## Numbered checkpoints
1. Audit only this slice's current code, contracts, previous release evidence and benchmark gaps; record exact touched symbols, relevant existing tests and retained requirements. Done when missing behavior and regression-only behavior are separated and the bounded path list is recorded.
2. Implement the compatible missing slice using existing architecture. Done when: Real task completion/time/steps/latency/fps/resources/output metrics and workarounds recorded vs prior same-studio run; no regression, J4 newly possible edit stage passes real save-close-reopen/export. No fabricated competitor score or untested hardware claim.
3. Verify, document and commit. Done when real targeted/typecheck and final full test/build outputs are quoted; applicable export comparisons, failure/recovery and real harness screenshots are inspected, help/tutorial/coverage and map are current, and validated work is committed.
