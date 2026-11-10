# CODEX-REPORT: ARCH-B1-framework-contracts-and-panel-registry

Agent: claude-opus
Result: done
Commits: 5e87e0c4 (contracts + live panel registry), 7d16fc80 (perf:arch D6 budgets), and the report commit.

Journey status: no journey changed. This is a pure refactor: qa:ui pr shows no new failing rows (688 | pass 552 | fail 119 | blocking 88, the same as B0c), and perf:arch passes every D6 budget.

Full report: planning/reports/ARCH-B1-framework-contracts-and-panel-registry.md

## Summary
- `src/shared/studioFramework/` holds the ADR-001 contracts. Runtime parts: the envelope with validation, and the decoy/locked-safe adapter over `UiPrefs`. The studio, bar, time and media contracts are types only (D1(b)).
- `shared/panelRegistry.ts` is the live source for AdvancedView, ViewApp and main's popOut. A parity test pins popOut per panel id. Centre minSize height is now ROW1_MIN. The gallery has a "Panel registry" row.
- `npm run perf:arch` (plus `:compare` and `:measure`) checks the D6 budgets and passes. The perf check setup was fixed for current builds, and heap is now sampled after GC.
- Tests: typecheck clean; targeted 34/34 and 3/3 pass. Full suite: 3240 tests, 3238 pass, 1 fail (pre-existing stray `src/renderer/src/thumbRefreshBus.ts`, manager delete), 1 skipped. Build ok, MAP regenerated.

## Follow-ups
- planning/queue/3511zz2b-INVESTIGATE-session-null-for-new-music-project.md: `getSession()` is null for a new unsaved music project. Check crash recovery and the harness `open({music:true})`.
- Manager: delete src/renderer/src/thumbRefreshBus.ts.
- Manager: sign off on the 88 stale qa:ui baselines (B0c).
