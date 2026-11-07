## STATE (updated 2026-11-07 by Claude)
Last commit: (checkpoint 1 commit below)
Done: 1 (Fader, Knob, Combobox, Menu/MenuList/ContextMenu, Toolbar in src/renderer/src/ui/Controls.tsx; uiLibrary 12/12, typecheck clean)
Next action: checkpoint 2 - write planning/app/checks/ui-gallery.mjs (model on components/music/Gallery.tsx) and run via planning/hw.ps1 check.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-component-library-and-tokens-b
Release: 1.6.8
Lane: A
Size: large
Depends: UX-component-library-and-tokens
Owns: src/renderer/src/ui, src/renderer/src/components (migration only), docs/design-system, test/uiLibrary.test.ts, planning/app/checks
Must-not-touch: native/ audio callback code, export pipeline behaviour

## Goal
Finish what 3434 (UX-component-library-and-tokens) did not: remaining components, harness gallery, migration of the top duplicates, screenshots, report. Done so far (see git log, docs/design-system/README.md): single-source tokens (src/shared/designTokens.ts -> ui/tokens.css via `npm run ui:tokens`), and in src/renderer/src/ui: Button, IconButton, Switch, Checkbox, RadioGroup, Tabs, SegmentedControl, Dialog, Badge, Card, ProgressBar, ErrorNotice, Skeleton, CounterDisplay, TextField, SearchField, Select, Slider, Section, InspectorRow, ListRow, Tooltip, Popover, ToastStack; test/uiLibrary.test.ts renders them with react-dom/server (test/ts-hooks.mjs loads .tsx).

## Checkpoints
1. Remaining components with the same state/aria/test standard: Fader and Knob (fine adjust with Shift, double-click reset, value readout, role=slider, aria-valuetext; reuse `stepValue`; match the mixer fader's +6 dB / unity travel from musicFaderTop), Combobox, Toolbar + ToolbarGroup with overflow (register through the shared registries), Menu / ContextMenu on `placePopover`. Done when: each has a uiLibrary test for roles, keyboard (rovingIndex/stepValue) and aria; `npm run typecheck` clean.
2. Harness gallery page (planning/app/checks/ui-gallery.mjs, modelled on components/music/Gallery.tsx) showing every component x state x theme (dark, light, accents, compact density, reduce-motion). Done when: `planning/hw.ps1 check planning/app/checks/ui-gallery.mjs` passes and writes shots to planning/app/shots/ui-gallery-*.png with the text-clip check clean.
3. Migrate the top 10 duplicates from planning/reports/UI-AUDIT.md section 1 without behaviour change (start with the `.modal-backdrop`/`.modal` dialogs in ProjectProtection, ProtectionDialogs, LibraryView, LibraryTransfer, RenderDialog -> `Dialog`; checkbox toggles -> `Switch` only where the label already says on/off; the five tab strips -> `Tabs`; `.mu-toggle` -> `Switch`). Done when: existing tests unchanged and passing, the related harness checks still pass, `npm run ui:audit` shows fewer distinct button/dialog implementations (quote before/after).
4. Docs: update docs/design-system/README.md (remove "not yet" items; add gallery screenshots via `npm run help:shot`), add new components to planning/reports/UI-FEATURE-INVENTORY.md if they add commands; `npm run docs:map`.
5. Full `npm test`, `npm run build`, typecheck; report planning/reports/UX-component-library-and-tokens.md; Status: done; CODEX-LOG line.

## Manager decisions (already made)
- Native `<select>`, `<input type=range>` and `<input type=checkbox>` stay the base of Select/Slider/Checkbox (keyboard and OS behaviour for free); only Fader/Knob are custom.
- Fonts (Inter, Space Grotesk, Share Tech Mono) are font-family stacks with system fallbacks; bundling font files needs a licence note in docs/DEPENDENCIES.md first (all three are OFL) and is a separate small step inside this task.
- Colours stay in styles.css/appearance.ts until 3435h slice A; the library only reads variables.
