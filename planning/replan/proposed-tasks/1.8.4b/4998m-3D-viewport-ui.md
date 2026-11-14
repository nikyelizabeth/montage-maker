# Task

Status: queued
Model: opus
Agents: claude-opus
Id: 3D-viewport-ui
Release: 1.8.4b
Lane: A
Size: large
Depends: 3D-timeline-export
Owns: src/renderer/src/components/Viewport3D*.tsx (new), src/shared/commands.ts (registrations), src/shared/menuModel.ts, test/ui/ baselines for the touched rows only, docs/help/
Must-not-touch: stable checkout/data, timeline core except documented hooks, a second page/studio selector (forbidden)
Tests: typecheck; command/menu snapshot tests; `npm run ui:inventory`; targeted qa:ui pages; one in-app check (add 3D layer, orbit/dolly/pan, switch camera views, move a layer with a gizmo, undo)
Output: commit sha, screenshots in planning/app/shots/
Major: yes
Patent: none known

## Platform fit
- Reuses: shared preview/monitor component, toolbar/popover/segmented-control components and tokens (docs/design-system), command registry, history/undo, transform gizmo patterns from the flat transform tool.
- Registers: commands viewport3d.orbit/dolly/pan/frameSelection/viewCustom/viewTop/viewFront/viewCamera/toggle3dLayer/addCamera/addLight, shortcuts, menu entries (Media or Window > 3D view; Ctrl K), inspector hooks.
- Specialised: only the Video / Music Video studios' composition view gains a "3D" toggle per layer and a view selector; Music studio unaffected.
- Tests: unit (commands, view math), qa:ui rows, all 7 themes, scales 100/150/200, saved layouts compatible.
- New shared pattern?: yes - viewport navigation tool set (orbit/dolly/pan + gizmos); written reason: no existing 3D navigation; define once in the gallery for reuse by Lighting Studio visualiser later.
- Workflow: toggle 3D on a layer, move the camera, see it in the shared preview, undo.
- Priority tier: Primary = 3D toggle on the layer + view selector; Secondary = orbit/dolly/pan tool buttons and gizmos; Advanced = custom views, frame-selection; Rare = viewport settings (grid, guides, safe areas).
- Map: UX organisation map rows + ui:inventory updated.

## Goal
3D viewport inside the existing composition preview (no new window): per-layer 3D toggle, camera/custom/top/front/side views, orbit/dolly/pan tools (mouse + keyboard), frame selection, move/rotate/scale gizmos with axis constraints, grid and guides, active-camera indicator, quality/proxy selector, CPU-fallback indicator. All actions are commands and undoable steps.

## Numbered checkpoints
1. Commands + views. Done when commands are registered once, Ctrl K finds them and switching views changes the preview through the shared renderer.
2. Navigation + gizmos. Done when orbit/dolly/pan and gizmo edits are keyboard/mouse reachable and undo/redo restores exact transforms (test).
3. Fallback + states. Done when CPU-fallback, loading and error states render and a11y checks report zero critical violations.
4. Self-review. Done when a board-less fidelity table (no mockup exists: say so) plus screenshots in all 7 themes and 100/150/200% are in the report; Size large -> UIREVIEW 4998n queued.

## Binding acceptance and execution
See 00-overview.md binding block; also Taskbar-safe UI, UI/UX excellence, help-text-out-of-the-way rules from CURRENT-RULES.
Commit rule: after tests pass commit on develop as "1.8.4b 3D: 3D-viewport-ui ... [major] (Claude)" on the final commit; update STATE before commit/stop.
