Task: AI-L5 · Result: partial (planner, parser and iteration done and tested; model call and panel entry point not built)

Changes:
- `src/shared/assistant/montagePlan.ts` (new): `buildMontagePlan`, `orderAssets`, `parseStyleReply` + `GUIDED_STYLE_SCHEMA`, `iterationBatch`.
- `test/montagePlan.test.ts` (new): 7 tests. They dry-run and apply the generated batches to an empty project with `planBatch` / `applyProjectBatch`.
- `docs/CHECKLIST.md`, `docs/HANDOFF.md` (Completed + Verification log), `docs/spec/2026-11-02-ai-plan.md` (section 9, "Changes during build").

Commits: dd9eddd AI: L5: guided creation planner

Checks:
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/montagePlan.test.ts`: 7/7 pass.
- Full `npm test` and `npm run build` not run (L5 is not a stage-end row).

Agent findings: none consulted.

Deviations / open questions:
- Pure part only. The model call, the Library asset feed and the panel entry point are not built; see plan section 9.
- Several sequential batches (≤ 40 ops each); the wiring must approve and apply them in order, and re-plan if the revision changes.
- Two Bash calls were refused in don't-ask mode (`git ls-files ...`, inline `node -e`); worked around, nothing blocked.

In-app checks: none.

Manual checks needed: none for this commit.
