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

## Not yet in the library (next slice)
Fader and Knob (fine adjust, reset, readout), Combobox, Toolbar with overflow, Menu / ContextMenu, Radio/Select theming beyond native, live harness gallery. Existing `Menu`, `ContextMenu`, `Popup` and `PanelMenu` in `components/` stay until they are migrated.
