# DIRECTIVE 2026-11-07 05:05 PT (owner): Suite-wide UI/UX excellence (permanent)

Binding for every current and future release, studio, feature and agent. Summary of the owner's directive (full text kept by the manager; key points below are binding):

1. One unified design system: shared tokens + shared components for buttons, icons, toggles, sliders, selectors, dropdowns, toolbars, menus, context menus, command palette, navigation, panels, inspectors, sidebars, tabs, docks, detachable windows, dialogs, notifications, progress, tooltips; typography, spacing, colour, borders, shadows, motion; hover/active/selected/focused/disabled/loading/error states; themes, accessibility, high contrast, display scaling. No duplicated styling or one-off custom controls.
2. Professional organization: group by function and workflow; primary/secondary/advanced hierarchy; predictable placement; context-sensitive toolbars and inspectors; organized menus; progressive disclosure; searchable commands with visible shortcuts; no needless clicks, deep nesting or undiscoverable features.
3. Design for current AND future capabilities: Video, Music, Combined, Live, Capture, Image, Documents, Sheets, Stage, Lighting, DJ, shared tools, plugins, AI/automation. Extensible registries for commands, toolbars, panels, inspectors, context menus, tracks/edit modes, presets, layouts; new features slot in without redesign or clutter.
4. Workflow efficiency: keyboard + mouse efficiency, drag-and-drop, consistent undo/redo, clear feedback, customizable workspaces; industry conventions with Mirage identity.
5. Responsive + multi-monitor: laptop to ultrawide, display scaling, collapsible panels, docking, toolbar overflow; preserve pop-outs and multi-monitor management; taskbar-safe.
6. PRESERVE EVERY EXISTING FEATURE: never remove, disable or hide functionality for looks; reorganize instead. Keep project compatibility, editing behaviour, shortcuts, workflows, security boundaries. No regressions.
7. Consistency across studios: shared concepts use shared components; studio-specific conventions kept where they matter.
8. Process: audit first, then component library/tokens, then systematic rollout; automated UI checks, visual regression, real interaction tests; coordinate agents to avoid conflicting patterns.
9. Acceptance (screenshots matching mockups is NOT enough): consistent shared controls; logical organization of all existing functionality; reusable extensible UI architecture; responsive layouts; consistent behaviour/feedback; no lost features; verified keyboard/accessibility; documented design standards; visual + functional QA across major workspaces; commercially polished whole.

Principle: one exceptionally designed professional suite, not separate apps. Beautiful without decoration, powerful without overwhelm.

## Implementation plan (manager, 2026-11-07)
Already covered: 3435f DAW polish, 3435g shared timeline, 3435g2 video efficiency, 3435g3 taskbar-safe, 3435h themes/shell/media/docs + design-standard lint, 3435h2 dialogs/onboarding/installer, 3435h3 accessibility/errors/empty states, 1.6.9-1.6.10 UX quality items.
Added (1.6.8, before 3436):
- 3435f1 UI audit + feature inventory baseline (P0, runs first; everything else measures against it)
- 3435f2 Shared component library, tokens, all interaction states, design-standard docs (P0)
- 3435f3 Extensible UI architecture: command/toolbar/menu/context-menu/panel/inspector registries with overflow + customization (P0)
- 3435h4 Studio organization pass: Live, Capture, Image, Documents, Player, Browser, Convert, Settings, menus (P1)
- 3435h5 UI QA gate: npm run qa:ui (visual regression studios x themes x sizes, feature reachability vs inventory, a11y, pop-out/docking, shortcuts unchanged) (P0, becomes a permanent release gate)
Future studios (Sheets, Stage, Lighting, DJ, AI): must use the registries + component library; their PLAN tasks carry this directive.
