## STATE (updated 2026-11-10T11:05 by claude-opus)
Last commit: (this commit) ARCH-B1: ALERT for manager — stray untracked thumbRefreshBus.ts still blocks lint:boundaries
Re-check 11:05: file still present (git status `?? src/renderer/src/thumbRefreshBus.ts`); inventory() is a pure fs walk, so no in-scope code fix exists. Escalated via planning/ALERT-A-stray-thumbRefreshBus.md.
Done: cp1 (5e87e0c4) contracts + live panel registry + parity; cp2 (7d16fc80) perf:arch PASS all D6 budgets; cp3 full npm test 3238/3240 (1 = stray thumbRefreshBus.ts), build ok, qa:ui pr 88 blocking = B0c, 0 new rows; report + log (2c8f7400); autocheck triage (this commit)
Next action: MANAGER deletes untracked src/renderer/src/thumbRefreshBus.ts (agents cannot delete/move; mv refused); then autocheck passes with no code change. No agent work left in this task.
Failing: lint:boundaries exit 1: "FAIL new layer violation src/renderer/src/thumbRefreshBus.ts" (untracked stub `export {}`, not in any commit)
Files in progress (uncommitted): none (pre-existing dirty planning/* files are not mine and were not committed)

# Task

Status: ready
Output: 5e87e0c4, 7d16fc80 (+ report commit)
Model: opus
Agents: claude-opus
Id: ARCH-B1-framework-contracts-and-panel-registry
Release: 1.6.11 (moved 2026-11-10: 1.6.10 is now a smaller, faster checkpoint)
Lane: A
Size: large
Depends: 3501
Owns: src/shared/studioFramework/ (new), src/renderer/src/**/panelRegistry.ts, AdvancedView/ViewApp/popOut call sites (registry reads only), gallery entries, package.json script for the perf check, tests
Must-not-touch: visible UI, saved settings/layout formats, shortcuts, native/

# Goal
B1 per ADR-001 (ACCEPTED, minimal set D1(b)) and the audit Â§7: contracts as TypeScript types in src/shared/studioFramework/ â€” registration envelope + validation (permissions/availability/compatibility/lifecycle fields reserved), StudioDescriptor, LayoutTemplate/WorkspaceLayout/LayoutPersistence (adapter over today's UiPrefs, D4), PanelRegistration, StudioBarSlots, TimeAxis. Make panelRegistry the live source for AdvancedView/ViewApp/popOut with a parity test (same popOut() result per panel id, D3; fix the center minSize note). Add component-gallery entries for the contracts' consumers. Wire the audit's perf check as a package script with the D6 budgets vs planning/app/shots/arch-perf-baseline.json.
Pure refactor: qa:ui pr 0 diffs; perf within budgets.

## Platform fit
- Reuses: panelRegistry, UiPrefs, gallery
- Registers: studioFramework registries (types only + panelRegistry live)
- Specialised: none yet
- Tests: parity test, contract validation tests, perf script within D6 budgets, qa:ui 0 diffs
- New shared pattern?: yes â€” approved at G1 (ADR-001)
- Workflow: none (no visible change)
- Priority tier: unchanged
- Map: none
- Deviations from the board: none (parity)


## Runner automatic check FAILED (2026-11-10T10:38:59)
After commit(s) c502349..2c8f740: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261110-103855.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.



## Runner automatic check FAILED (2026-11-10T10:40:24)
After commit(s) 2c8f740..7f621db: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261110-104020.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.

