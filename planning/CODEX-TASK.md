## STATE (updated 2026-11-07 by Claude)
Last commit: (see git log) UX-extensible-ui-architecture cp4 panel registry, cp6 extending.md, report; full npm test 2621 (2620 pass, 0 fail, 1 skip), build and typecheck clean
Done: all checkpoints cp1-cp7 and SE-7. Report planning/reports/UX-extensible-ui-architecture.md.
Next action: none (task done). Small deferred items are listed in the report.
Failing: none
Files in progress (uncommitted): none of mine

# Task

Status: done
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
