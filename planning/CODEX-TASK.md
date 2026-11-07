## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (cp2 batch 2 + docs)
Done: cp1 tokens; cp2 partial (24 components in src/renderer/src/ui/, uiLibrary test 10/10, ts-hooks loads .tsx via rolldown/utils); cp3 docs/design-system/README.md written (gallery NOT done). Task 3434 split: remainder is planning/queue/3434b-UX-component-library-and-tokens-b.md (Fader, Knob, Combobox, Toolbar overflow, Menu, gallery, migration, screenshots, report).
Next action: set Status done for this task (partial) and let the runner promote 3434b; nothing else in this file to do.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-component-library-and-tokens
Release: 1.6.8
Lane: A
Size: large
Depends: UX-audit-and-feature-inventory
Owns: src/renderer (shared components, tokens), docs/design-system, test/
Must-not-touch: native/ audio callback code, export pipeline behaviour

## Goal
Owner directive 2026-11-07 (section 1). One design family: a shared, documented component library on shared tokens, used by every later design task. 3435h slice A then builds the theme engine on these tokens (do not duplicate).

## Checkpoints
1. Tokens: colour roles (surfaces levels, text, accents incl. Mirage Pink #FF4F9A / Violet #9B7BFF, track/clip palette incl. colour-blind-safe set, state colours), type scale (Inter / Space Grotesk / Share Tech Mono counter), spacing, radii, borders, shadows, motion (durations/easings, reduce-motion aware), hit-target and font minimums, density (compact/normal). Single source; CSS variables generated.
2. Components with all states (hover, active, selected, focus-visible, disabled, loading, error): Button (primary/secondary/ghost/danger/icon), IconButton, Toggle/Switch, Checkbox, Radio, Slider + Fader + Knob (fine-adjust, double-click reset, value readout), Select/Dropdown, Combobox, TextField, SearchField, Tabs, SegmentedControl, Toolbar + ToolbarGroup with overflow, Menu/ContextMenu, Tooltip with shortcut hint, Popover, Dialog/Sheet, Toast, ProgressBar/Ring, Badge, Card, Panel/Section (collapsible), Inspector rows, ListRow, EmptyState, ErrorNotice, Skeleton, CounterDisplay. Keyboard + aria built in. Taskbar-safe positioning for floating elements.
3. Docs: docs/design-system/ (usage rules, do/don't, when to use which emphasis, examples) + a live component gallery page in the harness showing every component x state x theme.
4. Migrate the highest-impact duplicates from UI-AUDIT.md (top 10) to the library without behaviour change; existing tests unchanged.
5. Tests: component unit tests (states, keyboard, aria), gallery screenshots in all themes; raw-value lint (shared with 3435h slice D) passes for library code.
6. Report planning/reports/UX-component-library-and-tokens.md; Status: done.
