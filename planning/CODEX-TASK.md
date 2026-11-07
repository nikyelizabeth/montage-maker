## STATE (updated 2026-11-07 by Claude)
Last commit: (see git log) UX-extensible-ui-architecture SE-7 Focus mode (view.focusMode, key F video scope, shared/focusMode.ts, test/focusMode.test.ts 3/3, uiReachability+commands 24/24 with fixture regenerated, typecheck clean)
Done: SE-7 Focus mode (hides left/right/bottom + mixer, restores exact snapshot; per mode ref in App; music scope has no F binding yet); cp5 (reachability test, 4/4; command registry shared/commands.ts + store/commands.ts + Ctrl K + menuModel already exist, so cp1 and cp3 only need audit/gap-fill); cp2 (shared/toolbarModel.ts: ToolPriority, overflowOrder, registerToolbar; per-tool hide + "More" overflow already existed; Header still drops tail tools, wiring headerLayout to overflowOrder is a small remaining item)
Next action: cp4 panel registry (shared descriptor table over PANELS: id, default dock, min size, pop-out; saved layouts per studio/profile), then cp6 docs/design-system/extending.md, cp7 report; optionally feed overflowOrder into Header's headerLayout tools order.
Failing: none
Files in progress (uncommitted): none of mine (planning/ files were dirty on entry)

# Task

Status: ready
Model: sonnet
Id: UX-extensible-ui-architecture
Release: 1.6.8
Lane: A
Size: large
Depends: UX-component-library-and-tokens
Owns: src/renderer (command, toolbar, menu, panel, inspector registries; layout persistence), src/main (menus only), test/
Must-not-touch: native/ audio callback code, export pipeline behaviour

## Goal
Owner directive 2026-11-07 (sections 2-3). Future features slot into established patterns without redesign or clutter: Video, Music, Combined, Live, Capture, Image, Documents, Sheets, Stage, Lighting, DJ, plugins, AI.

## Checkpoints
1. Command registry: id, label, group, icon, shortcut (user-overridable later by 3554b), context predicate, handler. All existing commands from the inventory registered (adapter where needed, behaviour unchanged). Ctrl K searches it with shortcut hints.
2. Toolbar registry: groups by priority (primary/secondary/advanced); responsive overflow into a "more" menu instead of clipping; context-sensitive groups per selection/mode; user show/hide per group.
3. Menu + context-menu registry: menus built from commands; max 2 levels; consistent ordering conventions across studios.
4. Panel/dock registry + inspector schema: panels declare id, default dock, min size, pop-out capability; inspectors render from section schemas (progressive disclosure: basic/advanced). Saved layouts per studio and per profile; existing pop-outs and multi-monitor behaviour preserved.
5. Reachability test: every entry in test/fixtures/ui-feature-inventory.json resolves to a registered command reachable by menu or toolbar or Ctrl K, with the same shortcut as before. Done when: test passes and is part of npm test.
6. Developer doc docs/design-system/extending.md: how a new studio/feature adds commands, toolbars, panels, inspectors.
7. Report planning/reports/UX-extensible-ui-architecture.md; Status: done.


Owner 2026-11-07 05:32 PT: also SE-7 Focus mode: F toggles hiding all side/lower panels via the panel registry (timeline + preview fill the window), F again restores the exact previous layout; registered command in Ctrl K; works per studio; taskbar-safe.
