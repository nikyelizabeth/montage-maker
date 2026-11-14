# Task

Status: queued
Model: opus
Agents: claude-opus
Id: VAR-UI-manager
Release: 1.8.4
Lane: A
Size: large
Depends: VAR-propagate-conflicts
Owns: src/renderer/src/components/Variations*.tsx (new), src/shared/commands.ts (registrations), src/shared/menuModel.ts, test/ui/ baselines for the touched rows only, docs/help/
Must-not-touch: stable checkout/data, storage internals, timeline core except documented hooks
Tests: typecheck; command/menu snapshot tests; npm run ui:inventory; targeted qa:ui pages; one in-app check (create vertical variation, override a clip, change master, see conflict, resolve)
Output: commit sha, screenshots in planning/app/shots/
Major: yes

## Platform fit
- Reuses: shared dialogs/lists/badges/tokens (docs/design-system), Library thumbnails, command registry, export dialog chip pattern.
- Registers: commands variation.create/duplicate/switch/delete/resolveConflict/exportAll, menu entries (File > Variations; Ctrl K), inspector section "Inherited / Overridden" per item.
- Specialised: per-item inherit badge and "Reset to master" only in variation view; master view shows variation count.
- Tests: unit (commands), qa:ui rows, all 7 themes, scales 100/150/200, projects + saved layouts compatibility.
- New shared pattern?: yes - conflict view (shared with branching 4984); written reason: no existing side-by-side resolver; define once in the gallery.
- Workflow: make a master, "Create variation" from a template, tweak, keep in sync, export.
- Priority tier: Primary = variation switcher in the studio bar secondary area; Secondary = inspector inheritance section; Advanced = conflict list panel; Rare = variation kind settings.
- Map: UX organisation map rows + ui:inventory updated.

## Goal
UI for creating, switching, previewing and managing variations, inheritance badges and "reset to master" per item, the conflict view (side by side master vs mine with the three resolution actions), and variation list with thumbnails. One studio selector rule respected (no second page selector); switcher is a control in the Video/Music Video studio, not a page selector.

## Numbered checkpoints
1. Commands + switcher. Done when commands are registered once, Ctrl K finds them, switching variation changes preview via the shared resolver (no second player path).
2. Inheritance UI. Done when inspector shows inherited/overridden state, "reset to master" is undoable, keyboard reachable.
3. Conflict view. Done when it lists conflicts, resolutions apply through 4972 and undo.
4. Self-review. Done when board-less fidelity table (no mockup exists: state this) + screenshots in all 7 themes are in the report; owner rule: Size large -> UIREVIEW 4975 queued.

## Binding acceptance and execution
See 00-overview.md binding block; also Taskbar-safe UI, UI/UX excellence, help-text-out-of-the-way rules from CURRENT-RULES.
Commit rule: after tests pass commit on develop as "1.8.4 Variations: VAR-UI-manager ... [major] (Claude)" on the final commit; update STATE before commit/stop.
