# Design system

One component library (`src/renderer/src/ui/`, import from `'../ui'`) on one set of tokens (`src/shared/designTokens.ts`, generated to `src/renderer/src/ui/tokens.css` by `npm run ui:tokens`). Palette colours (`--bg`, `--panel`, `--text`, `--accent` ...) stay in `styles.css` / `src/shared/appearance.ts`; the theme engine (3435h slice A) overrides the same variables.

## Rules
1. Use a library component before writing markup. If a control is missing, add it to `ui/` first (with a test in `test/uiLibrary.test.ts`), then use it.
2. No raw colours or pixel sizes in library code. Use `var(--space-*)`, `--radius-*`, `--font-*`, `--shadow-*`, `--motion-*`, `--state-*`. `test/uiLibrary.test.ts` fails on `#hex`, `rgb()` and non-zero `px` in `ui.css`.
3. Every control has hover, active, selected, focus-visible, disabled, loading and error states. Colour is never the only signal.
4. Keyboard and aria are part of the component, not the caller's job. Icon-only buttons need a `label` (it is the accessible name and the tooltip).
5. Floating things (Tooltip, Popover, Toast, Dialog) stay inside the window: placement goes through `placePopover`, dialogs cap their height to the viewport and scroll. Nothing sits under the taskbar.
6. Respect `prefers-reduced-motion` and `data-reduce-motion`: durations are tokens and become `0ms`.
7. Minimums: hit target `--hit-target-min` (24px), font `--font-min` (11px). Compact density (`data-density='compact'`) shrinks padding and row height, never below these.

## Tokens
| Group | Variables |
|---|---|
| Brand | `--mirage-pink` #FF4F9A, `--mirage-violet` #9B7BFF |
| Track / clip | `--track-1` .. `--track-8` (Okabe-Ito based, colour-blind-safe) |
| Surfaces | `--bg`, `--panel`, `--panel-2`, `--surface-raised`, `--surface-overlay`, `--scrim` |
| State | `--state-hover`, `-active`, `-selected`, `-focus`, `-error`, `-warning`, `-success`, `--state-disabled-opacity` |
| Space | `--space-0` .. `--space-8` (0, 2, 4, 6, 8, 12, 16, 24, 32) |
| Shape | `--radius-sm/md/lg/pill`, `--border-thin/thick`, `--shadow-1/2/3` |
| Type | `--font-xs` .. `--font-xxl`, `--leading-*`, `--font-family-ui/display/counter` (Inter, Space Grotesk, Share Tech Mono with system fallbacks) |
| Motion | `--motion-fast/base/slow`, `--ease-out`, `--ease-in-out` |
| Density | `--row-height`, `--control-pad` |

## Components and when to use which
| Need | Use | Notes |
|---|---|---|
| Main action of a dialog or page | `Button kind="primary"` | one per view |
| Other actions | `Button` (secondary), `kind="ghost"` for low emphasis | |
| Destructive action | `Button kind="danger"` | pair with a confirming `Dialog` |
| Icon only | `IconButton label="..." shortcut="..."` | label required |
| On/off setting that applies at once | `Switch` | announces on/off |
| Pick several | `Checkbox`; pick one of few `RadioGroup`; mode of a view `SegmentedControl`; pages `Tabs` | arrows move, Home/End jump |
| Text, search, choice | `TextField`, `SearchField`, `Select` | `error` text sets aria-invalid |
| Number in a range | `Slider` | Shift+arrow = fine step, double-click = reset, readout is aria-valuetext |
| Blocking question | `Dialog` | focus trap, Escape, focus returns to the opener |
| Help on hover/focus | `Tooltip text shortcut` | shows the shortcut hint |
| Small settings panel | `Popover` | outside click and Escape close |
| Result of an action | `ToastStack` | errors use role=alert |
| Group / list / inspector | `Card`, `Section` (collapsible), `InspectorRow`, `ListRow` | |
| Status | `Badge` (text always), `ProgressBar`, `ErrorNotice`, `Skeleton`, `CounterDisplay` | |

## Do / don't
- Do keep one primary button per view; don't use `danger` for a normal action.
- Do give an error a way out (`ErrorNotice action`); don't show a bare "Failed".
- Do use `Switch` for immediate settings and `Checkbox` for form choices; don't mix them in one list.
- Don't use `title=` alone as the tooltip for a new control; use `Tooltip` or `IconButton label`.
- Don't add one-off classes for tabs, chips or toggles; extend the library.

## Also in the library
`Fader` and `Knob` (role=slider; arrows, Shift = fine, Page = x10, Home/End, Enter or double-click resets), `Combobox` (type to filter), `Menu` / `MenuList` / `ContextMenu` (roving focus, shortcuts shown), `Toolbar` (one tab stop; items that do not fit move into a "More" menu, none are hidden; an item runs `run` or a shared `commandId`, so it also appears in Ctrl K).

## Gallery
The live gallery shows every component in every state with selects for theme, accent, density and reduce-motion. It is for developers only: it opens with `MM_TEST_HOOKS=1 MM_TEST_GALLERY=ui` in an unpackaged build (`?view=ui-gallery`) and never in a packaged app. `planning/app/checks/ui-gallery.mjs` drives it (screenshots, a text-clip scan over every element, Fader/Knob/Toolbar/Dialog keyboard assertions).

![UI gallery, dark](../help/design-system/images/ui-gallery-dark.png)
![UI gallery, light](../help/design-system/images/ui-gallery-light.png)

## Migration status
Migrated to the library so far:
- **Dialog**: `UnsavedDialog`, `PasteAttributesDialog`, the Library dialogs (import, remove, empty removed, find duplicates, name prompt), `LibraryTransfer` (move/copy, encrypt, stop encrypting, save copies, collection add), `RenderDialog` (all four phases), `ProtectionDialogs` and `ProjectProtection` (wrapper markup only; the password/encryption logic is untouched). `role=dialog` in `npm run ui:audit`: 61 → 43. A child's `autoFocus` (for example Cancel in a destructive confirmation) now wins over "focus the first control".
- **Switch**: on/off settings in Preferences, Updates, Online assistant and Storage (`title`, `testId` props added). `ui:audit` counts `<Switch` as `role=switch` (1 → 12). Mute/solo/arm (`.mu-toggle`) are pressed buttons, not switches, and are not migrated yet: they keep a per-kind colour (warn/ok/danger) plus a check mark for colour-blind users, which `Button selected` cannot express until it has a per-kind selected colour.
- **Tabs / SegmentedControl**: SplitView "How to cut", the Inspector category strip.

Still on the old markup: `LibraryPickerDialog` (wraps the whole Library with no title), the other `.modal-backdrop` dialogs, the music `LowerPanel` tab strip (needs `Tabs` to support a per-tab test id, `aria-controls`, "no tab selected" while collapsed, and a collapse button outside the tablist), the Browser tab strip (each tab has a close button: needs a trailing-action slot), and the notification table checkboxes. They move one at a time without changing behaviour. Existing `Menu`, `ContextMenu`, `Popup` and `PanelMenu` in `components/` stay until migrated.
