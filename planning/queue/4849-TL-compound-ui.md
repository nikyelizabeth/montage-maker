# Task

Status: queued
Id: 4849-TL-compound-ui
Release: 1.8.1
Lane: A
Agents: cursor,claude
Model: haiku
Size: small
Owns: src/renderer/src/components/ timeline compound controls, src/renderer/src/store/ selection, src/shared/commands.ts, docs/help/video/compound-clips.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership, queues outside activated task
Tests: npm run typecheck; targeted tests and concrete checks below; final full npm test and npm run build; native checks if touched
Depends: 4848-TL-compound-ops; 4847-TL-sequence-tabs
Output: validated checkpoint SHA(s), actual test output, journey evidence and report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.1/SHARED-ACCEPTANCE-1.8.1.md

## Goal
Open compound to edit inside using breadcrumbs; select parent and ungroup through current command/Inspector/context menu system. Respect track locks and retain original scene/panel interactions.

## Numbered checkpoints
1. Audit only this slice's current code, contracts, previous release evidence and benchmark gaps; record exact touched symbols, relevant existing tests and retained requirements. Done when missing behavior and regression-only behavior are separated and the bounded path list is recorded.
2. Implement the compatible missing slice using existing architecture. Done when: Harness groups scene range, opens breadcrumb, changes child, returns, trims parent, undoes and ungroups; keyboard/dock/pop-out behavior and save-close-reopen preserve work with real screenshots.
3. Verify, document and commit. Done when real targeted/typecheck and final full test/build outputs are quoted; applicable export comparisons, failure/recovery and real harness screenshots are inspected, help/tutorial/coverage and map are current, and validated work is committed.
