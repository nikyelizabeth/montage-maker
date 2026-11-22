# Task

Status: queued
Id: 4847-TL-sequence-tabs
Release: 1.8.1
Lane: A
Agents: cursor,claude
Model: haiku
Size: small
Owns: src/renderer/src/components/ timeline tabs and Inspector, src/renderer/src/store/ timeline selection, src/shared/commands.ts, docs/help/video/sequences.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership, queues outside activated task
Tests: npm run typecheck; targeted tests and concrete checks below; final full npm test and npm run build; native checks if touched
Depends: 4846-TL-sequence-model
Output: validated checkpoint SHA(s), actual test output, journey evidence and report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.1/SHARED-ACCEPTANCE-1.8.1.md

## Goal
Sequence tabs and accessible command-search navigation; switching keeps per-sequence selection/playhead/view state, never alters another sequence or music content. Explicit active sequence and export target.

## Numbered checkpoints
1. Audit only this slice's current code, contracts, previous release evidence and benchmark gaps; record exact touched symbols, relevant existing tests and retained requirements. Done when missing behavior and regression-only behavior are separated and the bounded path list is recorded.
2. Implement the compatible missing slice using existing architecture. Done when: Harness creates two sequences with distinct media, switches, undoes, saves/closes/reopens and exports each intended sequence; keyboard/list alternative, detached window, Quick/Standard/Pro and 1280x800 checks pass with screenshots.
3. Verify, document and commit. Done when real targeted/typecheck and final full test/build outputs are quoted; applicable export comparisons, failure/recovery and real harness screenshots are inspected, help/tutorial/coverage and map are current, and validated work is committed.
