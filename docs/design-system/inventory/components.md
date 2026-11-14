# Shared controls catalogue (UX-2)

Source of truth for exports: `src/renderer/src/ui/index.ts`. Import as `import { … } from '../ui'` (or the package-relative path from the call site). Public contracts and tests: `docs/design-system/PATTERNS.md` §4. Living states: `ui/Gallery.tsx`.

## Catalogue (by module)

| Module | Exports | When to use |
|---|---|---|
| `Button` | `Button`, `IconButton`; type `ButtonKind` | Primary / secondary / ghost / danger actions; icon-only needs `label` (+ optional `shortcut`) |
| `Toggle` | `Switch`, `Checkbox`, `RadioGroup` | Immediate on/off (`Switch`); form multi (`Checkbox`); few exclusive options (`RadioGroup`) |
| `Tabs` | `Tabs`, `SegmentedControl`; type `TabItem` | Pages / panels (`Tabs`); view modes (`SegmentedControl`) |
| `Dialog` | `Dialog` | Blocking question; focus trap, Escape, taskbar-safe height |
| `ChoiceCards` | `ChoiceCards`; type `ChoiceCard` | Large mutually exclusive choices (cards) |
| `Display` | `Badge`, `Card`, `ProgressBar`, `ErrorNotice`, `Notice`, `Skeleton`, `CounterDisplay`; type `Tone` | Status, progress, non-blocking notices, loading placeholders, meters/readouts |
| `Fields` | `TextField`, `TextArea`, `SearchField`, `Select`, `Slider`, `TimecodeField` | Text, search, choice, numeric range, timecode |
| `Layout` | `Section`, `InspectorRow`, `ListRow` | Collapsible groups, inspector rows, selectable list rows |
| `Popup` | `Tooltip`, `Popover`, `ToastStack`; type `ToastItem` | Hover/focus help, small panels, action results |
| `DetailsMenu` | `DetailsMenu` | Disclosure menu built on shared dismiss behaviour |
| `Controls` | `Fader`, `Knob`, `Combobox`, `Menu`, `MenuList`, `ContextMenu`, `SplitButton`, `Toolbar` (+ helpers `sliderKey`, `filterOptions`, `splitOverflow`, `toolbarLabel`, `groupBreakBefore`, `overflowEntries`); types `ComboOption`, `MenuEntry`, `ToolbarItem` | Music/DAW controls, menus, overflow toolbars |
| `Playhead` | `Playhead`; type `PlayheadProps` | Shared playhead chrome |
| `TimelineElements` | `LoopRange`, `InOutFlag`, `MarkerPin`, `TrimHandle`, `HoverLine`, `trimBubbleText` | Shared timeline chrome (studios keep edit semantics) |
| `timelineLogic` | `snapTime`, `rulerSeek`, `loopAround`, `nudgeTime`, `bubbleText` | Pure timeline math |
| `usePlayheadScrub` | hook + `PlayheadScrub` types | Scrub interaction shared across studios |
| `keys` | `rovingIndex`, `tipText`, `stepValue` | Keyboard helpers for lists/sliders |
| `toolbarPrefs` | `applyToolbarPrefs`, `parseToolbarPrefs`, `moveToolbarItem`, `EMPTY_TOOLBAR_PREFS`; type `ToolbarPrefs` | Per-profile hide/reorder |
| `useMenuDismiss` | `useMenuDismiss`; type `MenuDismissReason`; re-export `MENU_IDLE_CLOSE_MS` | Shared menu dismiss timing |

## Still outside `ui/` (legacy or shell)

Documented in README “Migration status” and PATTERNS: Browser tab strip, remaining `.modal-backdrop` dialogs, legacy `components/Menu`, `Popup`, `ContextMenu`, `Section`, and shell chrome (`MenuBar`, `StatusStrip`, brand/icons under `components/`). New work must not add a parallel look; migrate or wrap with library controls.

## Completeness vs UX-2 pattern list

Roadmap UX-2 asks for buttons, fields, sliders/knobs, lists, trees, timeline primitives, inspector rows, panels, menus, dialogs, toasts:

| Pattern | In `ui/` today | Gap |
|---|---|---|
| Buttons / icon buttons | Yes | — |
| Fields / search / select / slider | Yes (+ TextArea, TimecodeField) | — |
| Sliders / knobs / faders | Yes | — |
| Lists | `ListRow` | Full virtualized tree control not a `ui/` primitive yet (studios use their own trees) |
| Timeline primitives | Playhead + LoopRange / flags / markers / trim / hover | Lane/ruler/zoom primitives still **proposed — needs G1** (PATTERNS) |
| Inspector rows / sections | Yes | — |
| Panels | Registry + shell (`panelRegistry`, Splitter), not a single `ui/Panel` | Configurable docking **proposed — needs G1** |
| Menus / context / split | Yes | Legacy menus until rollout finishes |
| Dialogs / toasts / tooltips | Yes | Remaining modal-backdrop dialogs |

## Tests that pin the catalogue

- `test/uiLibrary.test.ts` — states, a11y, raw-value lint on `ui.css`
- `test/designTokens.test.ts` — generated `tokens.css`
- `test/a11yKeyboard.test.tsx`, `test/popover.test.ts`, `test/toolbarModel.test.ts`, timeline element tests
