# UX-component-library-and-tokens

Agent: Claude
Result: partial (remainder in planning/queue/3434b-UX-component-library-and-tokens-b.md)

## Journey status
No user-facing screen changed; no journey stage touched. The library is not yet used by any screen (migration is 3434b cp3), so there is no regression surface beyond `styles.css` importing two new stylesheets.

## What was done
- cp1 tokens (66e31f94): `src/shared/designTokens.ts` is the single source; `npm run ui:tokens` generates `src/renderer/src/ui/tokens.css` (brand pink/violet, 8 colour-blind-safe track colours, state roles, scrim, spacing, radius, border, type scale and families, shadows, motion with reduce-motion zeroing, hit-target/font minimums, compact density). `test/designTokens.test.ts` fails when the committed CSS differs from the generated one.
- cp2 components (d22a82b6, 22b70d76), `src/renderer/src/ui/`: Button, IconButton, Switch, Checkbox, RadioGroup, Tabs, SegmentedControl, Dialog, Badge, Card, ProgressBar, ErrorNotice, Skeleton, CounterDisplay, TextField, SearchField, Select, Slider, Section, InspectorRow, ListRow, Tooltip, Popover, ToastStack, plus `keys.ts` (rovingIndex, tipText, stepValue). `ui.css` uses tokens only.
- cp3 docs: `docs/design-system/README.md` (rules, tokens, which component when, do/don't). Gallery NOT done.
- cp5 partial: `test/uiLibrary.test.ts` renders each component with react-dom/server (states, roles, aria, label links) and lints `ui.css` for raw colours/px. `test/ts-hooks.mjs` now loads `.tsx` (TypeScript 7 has no JS transpile API, so it uses `rolldown/utils` transformSync, loaded lazily).
- `docs/MAP.md` regenerated.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/uiLibrary.test.ts`: tests 10, pass 10, fail 0.
- designTokens 4/4 and appearance 12/12 (earlier run, 24/24 combined with the first 8 uiLibrary tests): fail 0.
- `npm run typecheck`: clean.
- Full `npm test` and `npm run build` NOT run (not the last commit of the task; 3434b cp5 runs them).

## Not done (3434b)
Fader, Knob, Combobox, Toolbar overflow, Menu/ContextMenu; harness gallery and screenshots; migration of the top-10 duplicates; keyboard behaviour (focus trap, Escape, arrow keys) is implemented but only the pure helpers are unit-tested, the DOM behaviour is for the gallery check; font files not bundled (stacks with system fallbacks).

## Codex decision
Native select/range/checkbox remain the base of Select/Slider/Checkbox for free keyboard and OS behaviour; fonts as stacks only until a licence note is added.
