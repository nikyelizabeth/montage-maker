# Extending the UI: commands, toolbars, panels, inspectors

A new studio or feature (Music, Capture, Stage, Lighting, plugins, AI ...) adds itself through these registries. Do not add one-off buttons, menus or windows.

## 1. Commands (`src/shared/commands.ts`)
Add a `COMMANDS` entry: id (`area.verb`), label, group, shortcut, scope, state rules (locked, password, capabilities). Bind a handler in `store/commands.ts`. It then appears in Ctrl K with its shortcut hint and can be used by menus and toolbars. Add the command to `planning/reports/UI-FEATURE-INVENTORY.md`; `test/uiReachability.test.ts` fails if a command loses its shortcut, scope or menu entry.

## 2. Toolbars (`src/shared/toolbarModel.ts`)
Call `registerToolbar(workspace, tools)`. Every tool id must be a command. Give each tool a `group`, `defaultIn` modes and, if needed, a `priority` (`primary` stays longest, `advanced` goes to "More" first; see `overflowOrder`). Users can hide any non-`essential` tool.

## 3. Menus (`src/shared/menuModel.ts`)
Menus are built from commands, at most two levels deep. Add the command to the right menu group; keep the ordering convention of the other studios.

## 4. Panels (`src/shared/panelRegistry.ts`)
Call `registerPanel({ id, title, dock, minSize, popOut, sections, studios })`.
- `dock`: default region (`left`, `center`, `right`, `bottom`).
- `minSize`: smallest usable size; layout code never goes below it.
- `popOut`: true only when `ViewApp` can render the panel in its own window (see `VIEW_READY` in `workspace.ts`).
- `sections`: sub-sections that can be popped out on their own.
- `studios`: which studios offer it (`panelsForStudio`).
Saved layouts use `layoutKey(studio, profile)`, one per studio and profile. Focus mode (`F`, `shared/focusMode.ts`) hides the side and lower regions and restores the exact layout, so a panel needs no extra code for it. Windows are placed inside the display work area (taskbar-safe).

## 4b. Studios (`src/shared/studioRegistry.ts`, ADR-001)
A studio declares a `StudioDescriptor` (`registerStudio`): label, accent tokens, layout template, bar slots (`identity`, `centre` = pages / transport / none, `status`, `actions` as command ids, `hideOrder` = which bar items give way first) and transport authority. The studio bar (`headerLayout.studioBarLayout`, `HeaderMontageStudioBar`) and `AdvancedView`'s regions read it instead of branching on the studio id. Since B2 only Music Video (`combined`) is registered; Video and Music still use their own code paths until B3 (gate G2). Layout templates (`layoutTemplate`, `gridRegions`) describe regions (min/max/default/title) and default panels; nothing is persisted by them (saved layouts keep today's `UiPrefs` shape until G4).

## 5. Inspectors
An inspector is a list of sections (`SectionDef` ids such as `montageSections`). Put basic controls in the first sections and advanced ones in collapsed sections (progressive disclosure). Reuse shared components and tokens from `docs/design-system/README.md`.

## Checklist for a new feature
1. Commands registered and in the inventory. 2. Tools via `registerToolbar`. 3. Panels via `registerPanel`. 4. Works at 100-200% scale and in every theme. 5. Docs/help page and harness screenshots. 6. `npm run docs:map`.
