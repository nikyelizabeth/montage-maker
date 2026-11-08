Task: SA4-document-link-model · Result: done

Changes:
- `src/shared/documents/model.ts` (new): document kinds, link modes (live/pinned/frozen/override), derived-asset info (AI results, tiled caches; reversible), `loadDocumentSet` / `legacyDocumentSet` (legacy projects load as one implicit video timeline), `wouldCreateCycle` / `addLink` / `findCycles`, `linkStatus` (missing-link, profile and protected states), `validateDocumentSet`, `cacheKey` (injected hash), `undoOwner`, `staleDependants`, `extractStandalone`, `packageManifest`, `relinkByHash`.
- `test/documentLinks.test.ts` (new): 12 tests (legacy load, cycles, missing links, profile/protected, cache keys, undo, stale, package/relink, validation).
- `docs/spec/2026-11-05-document-link-model.md` (new): spec.
- No existing file touched; nothing wired into the app, project format, preview or export.

Commits: b7384cd 1.6.5 engine: SA4-document-link-model: ... (on develop)

Checks:
- `npm run typecheck`: clean.
- `test/documentLinks.test.ts`: 12/12 pass.
- Full `npm test`: 2046 tests, 2045 pass, 0 fail (one not counted as pass, presumably skipped; I didn't check which). It includes the render plan and parity tests. No render code changed.
- `npm run build` not run: new files only, not imported by the app, and the task didn't require it.

Agent findings: none consulted.

Deviations / open questions:
- Pinned links count as dependency edges for cycle detection (conservative; documented in the spec).
- HANDOFF/CHECKLIST not updated: TASK.md didn't say this step completes a stage.
- Pre-existing uncommitted `src/renderer/src/styles.css` change and untracked `.vscode/` were left alone.

In-app checks: none (no UI).

Manual checks needed: none.
