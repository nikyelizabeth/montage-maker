# Pattern guide: one design language, shared patterns, specialised studios

Status: 2026-11-09 (ARCH-ui-layering-and-ownership, roadmap A1/A3; source `planning/roadmap/ADDENDUM-PLATFORM-ARCHITECTURE-2026-11-08.md`). This documents what EXISTS today. Nothing here is a new abstraction. Gaps are marked **proposed — needs G1** (manager approves framework contracts at gate G1). Layering and import rules: `docs/ARCHITECTURE-UI.md`. Owner roles: `planning/OWNERSHIP.md`. Component how-to: `docs/design-system/README.md`; adding to the library: `docs/design-system/extending.md`.

## 1. Design language (one for every studio)
| Element | Source of truth | Rule |
|---|---|---|
| Tokens | `src/shared/designTokens.ts` → `src/renderer/src/ui/tokens.css` (`npm run ui:tokens`) | Library CSS uses tokens only; `test/uiLibrary.test.ts` fails on raw `#hex`/`rgb()`/px in `ui.css`; `test/designTokens.test.ts` keeps tokens.css generated |
| Colour / themes | palette variables in `styles.css` + `src/shared/appearance.ts` (themes Mirage, Light, High contrast; accents) | Colour is never the only signal; brand gradient `--mirage-pink` → `--mirage-violet` only for brand surfaces (AI button, brand mark) |
| Type | `--font-xs`..`--font-xxl`, `--font-family-ui/display/counter`; min `--font-min` | `test/typographyScale.test.ts` |
| Spacing / shape | `--space-0..8`, `--radius-*`, `--border-*`, `--shadow-*`; density `--row-height`, `--control-pad` | hit target ≥ `--hit-target-min` |
| Motion | `--motion-*`, `--ease-*`; zero under reduce-motion | |
| Icons | `components/icons.tsx` `Icon({ name, size })` | one icon set; icon-only buttons need a label |
| Brand | `components/BrandMark.tsx` (`BrandMark`, `Wordmark`, `BrandLockup`) | A1 Sharp Peaks mark + MONTAGE MIRAGE wordmark (CURRENT-RULES "Brand") |
| Buttons | `ui/Button` (`Button`, `IconButton`) | one primary per view; `danger` only for destructive |
| Menus | `ui/Controls` `Menu`, `MenuList`, `ContextMenu`, `SplitButton` | shortcuts shown in rows |
| Dialogs | `ui/Dialog` | focus trap, Escape, taskbar-safe height |
| Sliders | `ui/Fields` `Slider`; `ui/Controls` `Fader`, `Knob` | Shift = fine step, double-click/Enter resets |
| Notifications / feedback | `ui/Popup` `ToastStack`; `ui/Display` `Notice`, `ErrorNotice`, `ProgressBar`, `Skeleton`, `Badge` | errors give a way out |
| Tooltips | `ui/Popup` `Tooltip`; `IconButton label` | shortcut hint inside the tooltip; no `title=` alone for new controls |
| Help | `components/InfoTip.tsx`, `help/TourOverlay.tsx`, `help/TutorialPanel.tsx`, `help/tooltips.ts` | explanations behind "?" / tooltips, not in the layout |

## 2. Shared interaction patterns
| Pattern | Implementation today | Contract (how a studio uses it) | Tested in | Gap |
|---|---|---|---|---|
| Menu row (File Edit View Media AI Tools Window Help) | `components/MenuBar.tsx`, entries from `store/menuItems.ts`, native menu in `src/main` | entries are commands from the registry | `test/menuItems.test.ts`, `test/nativeMenu.test.ts`, harness `ux-menu-row-everywhere` | — |
| Commands + shortcuts + Ctrl K | `src/shared/commands.ts` (registry), `store/commands.ts` `runCommand`, `useShortcuts.ts`, `components/CommandSearch.tsx`, `components/ShortcutsDialog.tsx` | register once with id/label/shortcut; every access point runs the same id | `test/commands.test.ts`, `test/shortcuts.test.ts`, `test/commandSearch.test.ts` | typed capability registries (availability/permissions per studio): **proposed — needs G1** |
| Studio bar / toolbars | `components/Header.tsx`, `components/TopBar.tsx`, `HomeTopBar.tsx`; `ui/Toolbar` (overflow to "More", `commandId` items), `ui/toolbarPrefs.ts` (hide/reorder) | one page selector on the LEFT (studio pill); export estimate chip before Export (`ToolbarEstimate`, `MusicToolbarEstimate`, `SplitToolbarEstimate`); AI button in brand gradient | `test/toolbarModel.test.ts`, `test/headerLayout.test.ts`, `test/uiLibrary.test.ts` | three estimate wrappers per studio; shared studio-bar contract: **proposed — needs G1** |
| Navigation (pages, studios, back) | `navigation/` (`navState` reducer, `useNavigation`) | change page/studio only through it | `test/studioNav.test.ts`, `test/navigationStore.test.ts` | — |
| Docks / panels / splitters | `components/Splitter.tsx`; `ViewPanels.tsx`, `PanelVisibility.tsx`, `AddPanelButton.tsx`; Music `music/LowerPanel.tsx`, `MixerDrawer.tsx` | panels sized with Splitter (keyboard, reset); visibility persisted per workspace | `test/workspaceMode.test.ts`, `test/focusMode.test.ts` | configurable regions / docking contract: **proposed — needs G1** |
| Inspector | `components/InspectorShell.tsx` (`defs`, `ids`, `prefs`, `onPrefs`), `InspectorGroup.tsx`, `ui/Layout` `InspectorRow`, `Section` | studios supply section defs; rows use library fields | `test/uiReachability.test.ts` | inspector-section registry: **proposed — needs G1** |
| Status | `components/StatusStrip.tsx` (`status`, `autosave`, `studioLine`) | one strip at the bottom; studio adds `studioLine` | harness qa:ui shots | — |
| Transport | Video: `components/TransportBar.tsx` (`engine`, `playing`, `rate`, ...); Music: `components/music/TransportBar.tsx` (`useTransportState`, audio-service transport) | same buttons, order and shortcuts; engines differ | `test/playerKeys.test.ts`, `test/transport.test.ts`, `test/transportAuthority.test.ts` | shared transport primitive: **proposed — needs G1** (B4) |
| Timeline elements | `ui/Playhead`, `ui/TimelineElements` (`LoopRange`, `InOutFlag`, `MarkerPin`, `TrimHandle`, `HoverLine`), `ui/timelineLogic`, `ui/usePlayheadScrub` | studios keep editing semantics; visuals come from these | `test/timelineElements.test.tsx`, `test/timelineLogic.test.ts`, `test/playheadScrub.test.tsx`, `test/timelineVisuals.test.ts` | lanes/ruler/zoom primitives: **proposed — needs G1** (B4, gate G3) |
| Context menus | `ui/Controls` `ContextMenu` (new); legacy `components/ContextMenu.tsx` (`x`, `y`, `items`, `onClose`) and `TitlePrompt` | entries come from commands where they exist | `test/menuItems.test.ts`, `test/accessibility.test.ts` | legacy one migrates to `ui` (3435h rollout) |
| Popovers / placement | `ui/Popup` `Popover`; legacy `components/Popup.tsx`, `components/Menu.tsx`; placement `components/usePopoverPlace.ts` | stays inside the work area (taskbar-safe) | `test/popover.test.ts` | `usePopoverPlace` lives in `components/` but `ui/` uses it (ratcheted layer violation; move into `ui/`) |
| Pop-outs / multi-window | `components/PopOut.tsx` (`PopOutButton({ id })`, `Detached`), `DetachedRail.tsx`, shell `MonitorApp`/`PlayerApp`/`ViewApp`, `store/windowChrome.ts`, `store/viewReplica.ts` | a panel pops out by `WindowKey`; windows placed in the workArea | `test/windowState.test.ts`, `test/detachedParity.test.ts` | — |
| Responsive behaviour | `ui/Toolbar` overflow, `headerLayout` breakpoints, density tokens | nothing is hidden; it moves to overflow | `test/headerLayout.test.ts`, qa:ui matrix (1366/1920, 100/150 %) | — |
| Persisted workspaces | `store/workspace.ts`, `src/shared/workspacePreset.ts`, `src/shared/workspaceMode.ts` (Quick/Standard/Pro), `WorkspacePresetDialog.tsx` | format changes = gate G4 | `test/workspacePreset.test.ts`, `test/workspaceMode.test.ts` | layout templates per studio: **proposed — needs G1** |
| Empty states | `components/EmptyState.tsx` (`model`, `handlers`) | one component, studio supplies the model | `test/emptyStates.test.ts` | — |
| Locks | `components/SectionLock.tsx`, `LockScreen.tsx`, `SecretPad.tsx` | standard unlock card (PIN pad / password) | `test/uiSecurity.test.ts` | — |

## 3. What studios may specialise
Studios (Video, Music, Music Video, Player, Browser, Library) are related, not copies. A studio MAY specialise:
- its editors and their semantics (clip editing, piano roll, drum editor, mixer, arrangement, browser tabs);
- which panels exist, their default arrangement, and studio-specific inspector sections;
- studio-only controls when the workflow needs them (e.g. `Fader`/`Knob`/meters in Music), built from tokens and placed in `ui/` once a second studio needs them;
- the `studioLine` in the status strip and the items in its studio bar (via `Toolbar` items / commands).

A studio MUST NOT: add a second page/studio selector, its own menu row, its own dialog/button/tooltip look, raw colours or sizes, its own shortcut for a registered command, or a per-studio fork of a shared component with `if (studio === ...)` branches.

## 4. Shared components: owner, public contract, tests
Owner roles from `planning/OWNERSHIP.md`. "DS" = Design system. All `ui/` exports come from `src/renderer/src/ui/index.ts`.

| Component | Owner | Public contract (props → events) | Tested in |
|---|---|---|---|
| `Button`, `IconButton` (`ui/Button`) | DS | native button props + `kind` (primary/secondary/ghost/danger), `loading`, `error`, `selected`, `tone` (warn/ok/danger), `shortcut`; `IconButton` needs `label` → `onClick` | `test/uiLibrary.test.ts`, `test/a11yKeyboard.test.tsx` |
| `Switch`, `Checkbox`, `RadioGroup` (`ui/Toggle`) | DS | `label`, `checked`, `disabled`, `error`, `hint`, `title`, `testId`, `hideLabel` (Switch) → `onChange(checked)`; RadioGroup `value`/`options` → `onChange(value)` | `test/uiLibrary.test.ts` |
| `Tabs`, `SegmentedControl` (`ui/Tabs`) | DS | `label`, `items: TabItem[]`, `value` (or `null`), `trailing`, `vertical` → `onChange(value)`; `SegmentedControl showLabel` shows `label` as a muted caption before the pills (Performance panel "Sort by") | `test/uiLibrary.test.ts` |
| `Dialog` (`ui/Dialog`) | DS | `title`, `children`, `actions`, `size` S/M/L or `width`, `danger: { object }`, `dismissible`, `icon`, `details` → `onClose()` | `test/uiLibrary.test.ts`, `test/a11yKeyboard.test.tsx` |
| `Badge`, `Card`, `ProgressBar`, `ErrorNotice`, `Notice`, `Skeleton`, `CounterDisplay` (`ui/Display`) | DS | `Badge { tone, children }`, `Card { selected }`, `ProgressBar { label, value? }`, `ErrorNotice`/`Notice` (message, action, dismiss), `Skeleton { lines }`, `CounterDisplay { label, value }` | `test/uiLibrary.test.ts` |
| `TextField`, `SearchField`, `Select`, `Slider` (`ui/Fields`) | DS | `label`, `value`, `placeholder`, `error`, `testId`; Slider `min`, `max`, `step`, `reset`, `format`, `disabled` → `onChange(value)` | `test/uiLibrary.test.ts` |
| `Section`, `InspectorRow`, `ListRow` (`ui/Layout`) | DS | `Section { title, defaultOpen, actions }`; `InspectorRow { label }`; `ListRow { selected, current, disabled, title }` → `onClick`, `onKeyDown` | `test/uiLibrary.test.ts` |
| `Tooltip`, `Popover`, `ToastStack` (`ui/Popup`) | DS | `Tooltip { text, shortcut }`; `Popover { label, trigger, disabled?, testId?, children | (close) => children }` (render-function children = inline confirm whose own buttons close it; Esc inside closes only the popover, not a surrounding Dialog); `ToastStack { items: ToastItem[] }` → `onDismiss(id)` | `test/uiLibrary.test.ts`, `test/popover.test.ts` |
| `Fader`, `Knob`, `Combobox`, `Menu`, `MenuList`, `ContextMenu`, `SplitButton`, `Toolbar` (`ui/Controls`) | DS | `Fader { label, db, maxDb, resetDb }` → `onChange(db)`; `Knob { label, value, min, max, step, reset, format }` → `onChange`; `Combobox { label, value, options }` → `onChange`; `Menu { label, trigger, entries: MenuEntry[], tb }`; `ContextMenu { at, entries, label }` → `onClose`; `SplitButton { label, shortcut, menuLabel, entries }` → `onClick`; `Toolbar { label, items: ToolbarItem[] (run or commandId), orientation, pressedLook }` | `test/uiLibrary.test.ts`, `test/toolbarModel.test.ts` |
| `Playhead`, `usePlayheadScrub` (`ui/Playhead`, `ui/usePlayheadScrub`) | DS | `PlayheadProps { left, noHead, dragging, bubble, snapTag }` → `onScrubStart`; hook returns `PlayheadScrub` | `test/playheadScrub.test.tsx` |
| `LoopRange`, `InOutFlag`, `MarkerPin`, `TrimHandle`, `HoverLine` (`ui/TimelineElements`) | DS | position `left` (+`width`), `selected`, `label`, `side` → `onSelect`, `onTrimStart` | `test/timelineElements.test.tsx` |
| `timelineLogic`, `keys`, `toolbarPrefs` (pure) | DS | `snapTime`, `rulerSeek`, `loopAround`, `nudgeTime`, `bubbleText`; `rovingIndex`, `tipText`, `stepValue`; `applyToolbarPrefs`, `parseToolbarPrefs`, `moveToolbarItem` | `test/timelineLogic.test.ts`, `test/uiLibrary.test.ts`, `test/toolbarModel.test.ts` |
| `Icon` (`components/icons.tsx`) | DS (lives in components today) | `name: IconName`, `size` (move into `ui/`: **proposed — needs G1**) | qa:ui shots |
| `BrandMark`, `Wordmark`, `BrandLockup` (`components/BrandMark.tsx`) | DS | `size`, `title`, `variant` inline/stacked | `test/brand.test.ts`, `test/brandAssets.test.ts` |
| `MenuBar` (`components/MenuBar.tsx`) | Feature UI (shell) | entries from `store/menuItems.ts` | `test/menuItems.test.ts` |
| `InspectorShell`, `InspectorGroup` | Feature UI | `InspectorShell { defs, ids, prefs, onPrefs, actions, head }`; `InspectorGroup { title, hint, openFor, heading }` | `test/uiReachability.test.ts` |
| `Splitter` | Feature UI | `orientation`, `label`, `value`, `min`, `max`, `after` → `onChange`, `onCommit`, `onReset` | qa:ui / harness |
| `StatusStrip` | Feature UI | `status`, `autosave`, `studioLine`, `pollMs` | qa:ui shots |
| `EmptyState` | Feature UI | `model`, `handlers`, `disabled`, `compact` | `test/emptyStates.test.ts` |
| `PopOutButton`, `Detached` (`components/PopOut.tsx`) | Feature UI + Platform | `id: WindowKey`, `label` / `what` | `test/detachedParity.test.ts` |
| `InfoTip` | Feature UI | `topic` | `test/accessibility.test.ts` |
| Legacy `components/Menu.tsx`, `components/Popup.tsx`, `components/ContextMenu.tsx`, `components/Section.tsx` | Feature UI | kept until migrated to the `ui/` equivalents (README "Migration status") | `test/menuItems.test.ts`, `test/popover.test.ts` |

## 5. Gaps (all **proposed — needs G1**; none is built by this document)
1. Typed capability registries (studio capabilities, media types, panels, inspector sections, importers/exporters) with availability and permissions.
2. Workspace regions / layout templates / docking contract shared by all studios.
3. Shared studio-bar contract (one estimate chip component instead of three wrappers).
4. Shared transport primitive over the two TransportBars.
5. Timeline lanes/ruler/zoom/scroll primitives (B4, gate G3) and asset-browser primitives.
6. `features/<area>/{view,model}` folders and a renderer `services/` IPC client layer (see `docs/ARCHITECTURE-UI.md`).
7. Move `Icon` and `usePopoverPlace` into `ui/`; migrate legacy Menu/Popup/ContextMenu/Section.
