## STATE (updated 2026-11-10 by claude-opus)
Last commit: (this commit) ARCH-B1 cp1 contracts + live panel registry
Done: cp1 contracts (src/shared/studioFramework/), panelRegistry live for AdvancedView/ViewApp/main popOut + parity test, centre minSize fix, UiPrefs adapter + decoy/locked persistence tests, gallery row, MAP regenerated
Next action: cp2 perf script (package script perf:arch + D6 budget compare vs arch-perf-baseline.json), run it on a fresh build; then full npm test, build, qa:ui pr vs B0c's known 88 stale rows
Failing: lint:boundaries FAIL only for pre-existing stray src/renderer/src/thumbRefreshBus.ts (manager delete, B0c)
Files in progress (uncommitted): none

# Task

Status: ready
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
