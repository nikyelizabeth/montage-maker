# Task

Status: queued
Id: 4860-TL-debt-flags
Release: 1.8.1
Lane: A
Agents: cursor,claude
Model: haiku
Size: small
Owns: docs/DEBT.md, docs/FLAGS.md, src/renderer/src/components/PanelMenu and PreviewPanels shared types only if justified, related tests
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership, queues outside activated task
Tests: npm run typecheck; targeted tests and concrete checks below; final full npm test and npm run build; native checks if touched
Depends: 4859-CC8-frame-crop; 4853-TL-E6-E7-residual
Output: validated checkpoint SHA(s), actual test output, journey evidence and report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.1/SHARED-ACCEPTANCE-1.8.1.md

## Goal
MT-1 review D-003 PanelMenu/PreviewPanels cycle for a bounded type-only extraction justified by current boundary metrics; skip code change if already fixed/no relevant benefit. MT-3 register any temporary timeline/multicam flag with owner, purpose and retirement evidence; remove only flags whose criteria actually pass.

## Numbered checkpoints
1. Audit only this slice's current code, contracts, previous release evidence and benchmark gaps; record exact touched symbols, relevant existing tests and retained requirements. Done when missing behavior and regression-only behavior are separated and the bounded path list is recorded.
2. Implement the compatible missing slice using existing architecture. Done when: Boundary metrics show no new cycle/serious regression; unchanged gestures/undo targeted tests pass if code changes; debt evidence and flag decisions recorded, no security or project recovery fallback removed.
3. Verify, document and commit. Done when real targeted/typecheck and final full test/build outputs are quoted; applicable export comparisons, failure/recovery and real harness screenshots are inspected, help/tutorial/coverage and map are current, and validated work is committed.
