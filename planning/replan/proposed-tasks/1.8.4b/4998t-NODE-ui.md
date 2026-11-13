# Task

Status: queued
Model: opus
Agents: claude-opus
Id: NODE-ui
Release: 1.8.4b
Lane: A
Size: large
Depends: NODE-engine-cache; 3D-inspector-ui
Owns: src/renderer/src/components/NodeGraph*.tsx (new), src/shared/commands.ts (registrations), src/shared/menuModel.ts, test/ui/ baselines for the touched rows only, docs/help/
Must-not-touch: stable checkout/data, layer stack UI behaviour (the two views must stay in sync, not replace each other), a second page selector (forbidden)
Tests: typecheck; command/menu snapshot tests; `npm run ui:inventory`; targeted qa:ui pages; one in-app check (open node view of a layer comp, add a blur node and a merge, switch back to layer view and see the same result, undo)
Output: commit sha, screenshots in planning/app/shots/
Major: yes
Patent: none known

## Platform fit
- Reuses: shared panels/dialogs/minimap-style components and tokens, preview, inspector (selected node shows the same sections as the matching layer), command registry, history.
- Registers: commands nodes.view/addNode/connect/disconnect/group/ungroup/frameAll/focusNode/toggleCacheBadge; menu entries (View or Window > Node view; Ctrl K); shortcuts.
- Specialised: the node view is a panel/tab in the composition area of Video / Music Video studios; same selection and playhead as the layer view.
- Tests: unit (commands, layout maths), qa:ui rows, all 7 themes, scales 100/150/200.
- New shared pattern?: yes - node-graph canvas (pan/zoom, ports, wires, group boxes, minimap); written reason: none exists; define once in the gallery, reusable for the modular builder (1.8.7) later.
- Workflow: stay in layers for simple work, open node view for complex branching, return without loss.
- Priority tier: Primary = view switch layer/node; Secondary = node palette and inspector; Advanced = groups, cache badges; Rare = layout settings.
- Map: UX organisation map rows + ui:inventory updated.

## Goal
Node editor UI: pan/zoom canvas, add/connect/disconnect nodes with typed ports (invalid connections refused with a reason), node palette (searchable, also Ctrl K), groups, per-node thumbnails/cache badge, selection synced with the layer view and preview, keyboard operation (full keyboard graph editing and a11y names for nodes/ports), "node-only" badge when a graph cannot be shown as layers.

## Numbered checkpoints
1. Canvas + commands. Done when commands are registered once and graph edits are undoable (test).
2. Sync. Done when an edit in node view appears in layer view and vice versa (test + in-app check) and node-only graphs show the badge.
3. Keyboard + a11y. Done when every graph action is keyboard reachable and a11y checks report zero critical violations.
4. Self-review. Done when a fidelity table (no mockup: say so) + 7-theme screenshots are in the report; Size large -> UIREVIEW 4998u queued.

## Binding acceptance and execution
See 00-overview.md binding block; also Taskbar-safe UI, UI/UX excellence rules.
Commit rule: after tests pass commit on develop as "1.8.4b 3D: NODE-ui ... [major] (Claude)" on the final commit; update STATE before commit/stop.
