# Task

Status: queued
Model: opus
Agents: claude-opus
Id: BRANCH-UI-compare-merge
Release: 1.8.4
Lane: A
Size: large
Depends: BRANCH-merge, VAR-UI-manager
Owns: src/renderer/src/components/Branches*.tsx (new), src/shared/commands.ts (registrations), src/shared/menuModel.ts, docs/help/, test/ui/ baselines for touched rows only
Must-not-touch: stable checkout/data, storage internals, conflict view component (reuse from 4974)
Tests: typecheck; command/menu snapshot tests; npm run ui:inventory; targeted qa:ui pages; one in-app check (branch, change mix, A/B compare, merge two tracks, undo)
Output: commit sha, screenshots
Major: yes

## Platform fit
- Reuses: conflict view and lists from 4974, snapshot/history panel patterns, command registry, shared dialogs/tokens.
- Registers: commands branch.create/switch/compare/merge/delete/history, File > Branches menu, Ctrl K entries.
- Specialised: A/B compare toggle plays each branch through the same preview resolver (no second player).
- Tests: unit + qa:ui rows in all 7 themes, scales 100/150/200, saved layouts/shortcuts compatibility.
- New shared pattern?: no (reuses 4974 conflict view); history list reuses the existing snapshot list pattern.
- Workflow: "try an alternate mix without losing the current one", compare, merge the parts I like.
- Priority tier: Primary = current-branch chip in the studio bar; Secondary = branch list; Advanced = merge picker; Rare = branch settings.
- Map: UX map rows + ui:inventory.

## Goal
Branch UI: create/switch/rename/delete, history list, A/B compare (quick toggle + optional split), merge picker with per-track/clip/mix-setting checkboxes, shared conflict view, clear "you are on branch X" state, all undoable. Quick/Standard/Pro never hide data (Quick may collapse the picker to "Take everything from branch"; the full picker stays reachable).

## Numbered checkpoints
1. Switch + history. Done when switching a branch updates preview, a before-switch snapshot is listed, keyboard reachable.
2. Compare. Done when A/B toggle plays both through the shared resolver and export of each side matches preview (parity test reuse).
3. Merge UI. Done when picking items, dependency refusal text, conflict resolution and undo work in the app (screenshots).
4. Self-review. Done when fidelity-style table (no mockup: say so) and all-theme screenshots are in the report; UIREVIEW 4985 queued (Size large).

## Binding acceptance and execution
See 00-overview.md binding block; also Taskbar-safe UI, UI/UX excellence, help-text rules from CURRENT-RULES.
Commit rule: after tests pass commit on develop as "1.8.4 Variations: BRANCH-UI-compare-merge ... [major] (Claude)" on the final commit; update STATE before commit/stop.
