# FIX-QA-1.6.23-health
Agent: Claude
Result: done

## What / why
`npm run health:check` failed with new high-complexity (cyclomatic >= 40) functions in the documents area. Refactor only; no behaviour change; baseline not updated.

- `src/shared/documents/ops.ts`: `applyDocumentOp` (139) is now a thin dispatcher (prefix-free switch of case labels) over group handlers `applyCreateOp`, `applyEditOp`, `applyPdfEditOp`, `applyLifecycleOp`, `applyMindMapOp`, `applyLinkOp`, `applyChordOp`. Case bodies moved verbatim; public signature unchanged.
- `src/renderer/src/components/documents/DocumentsWorkspace.tsx`: extracted `TextDocumentPanel`, `RecoveryOffers` and `scriptPreviewLines`. Show-toggle state stays in the parent (no state reset on remount).
- `src/shared/documents/projectDocuments.ts`: `validateProjectDocuments` measured 41 (also failing, not listed in the task); extracted `missingBodyIssues` with identical issue order.

## Tests
- `npm run typecheck`: clean.
- documents tests (workspace, pdf, chord, graphVersions, scriptMathMaps, links, timing): 52 tests, 52 pass, 0 fail.
- `npm run health:check`: "Health check OK: no new serious regression" (52 high-complexity functions vs baseline 56).
- Full `npm test` not run (refactor-only, task scope); in-app harness not run.

## Deviations
Touched `projectDocuments.ts` (outside the Owns list; Overlap-ok: yes) because it blocked the gate.
