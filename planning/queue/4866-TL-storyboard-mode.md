# Task

Status: queued
Id: 4866-TL-storyboard-mode
Release: 1.8.1
Lane: A
Agents: cursor,claude
Model: haiku
Size: small
Owns: src/renderer/src/components/ storyboard view (reuse existing Storyboard.tsx after audit), src/shared/storyboard.ts after audit, src/shared/commands.ts, docs/help/video/storyboard.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership, queues outside activated task
Tests: npm run typecheck; targeted tests and concrete checks below; final full npm test and npm run build; native checks if touched
Depends: 4849-TL-compound-ui; 4847-TL-sequence-tabs
Output: validated checkpoint SHA(s), actual test output, journey evidence and report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.1/SHARED-ACCEPTANCE-1.8.1.md

## Goal
Owner request 2026-11-12 19:18 PT (video editor gaps). Storyboard mode: a grid of cards (one per clip or scene) that the user reorders, then builds a rough timeline on the active sequence in one undoable operation. Licence-free only: own code or permissive dependencies; no third-party assets.

## Numbered checkpoints
1. Audit only this slice's current code, contracts, previous release evidence and benchmark gaps; record exact touched symbols, relevant existing tests and retained requirements. Audit the existing Storyboard.tsx and src/shared/storyboard.ts first: they may already cover scene storyboards; reuse them and add only the missing card-to-timeline path. Done when missing behavior and regression-only behavior are separated and the bounded path list is recorded.
2. Implement the compatible missing slice using existing architecture. Done when: reordering cards and building the rough timeline is one undoable op; the active sequence only is changed; keyboard reorder and list alternative exist; save-close-reopen keeps the built timeline; existing scene storyboard behavior is unchanged (regression tests pass).
3. Verify, document and commit. Done when real targeted/typecheck and final full test/build outputs are quoted; applicable export comparisons, failure/recovery and real harness screenshots are inspected, help/tutorial/coverage and map are current, and validated work is committed.
