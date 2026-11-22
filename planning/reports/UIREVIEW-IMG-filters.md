# UIREVIEW-IMG-filters
Agent: Claude
Result: done
Verdict: PASS (0 critical, 0 high, 0 medium; 4 low). No FIX task needed.

## Evidence read
- App shot: planning/app/shots/image-filters-mirage-1366x768.png (Mirage, 1366x768 only; desktops 2/3/4, other themes and scales were not shot by the builder and not re-shot here).
- Board: planning/designs/concept/ImageV6.png (a layer-based Photo workspace with an Effects tab). Source: src/renderer/src/components/image/imageFiltersUi.tsx, src/main/imageStudio.ts, planning/reports/IMG-filters.md.
- No commands were run; this review is read-only. Test counts come from the builder's report, not from a run here.

## Difference table (board vs app)
| Element | Board | App | Difference | Severity |
|---|---|---|---|---|
| Overall layout | Photoshop-style workspace: tool rail, layer panel, Effects tab | Existing 1.7.2 Image Studio: preview plus a right-hand Crop/Adjust/Filter/Local tab panel | The board is a later layer-based target; filters sit in the established tab panel. This is a Flexible-tier placement choice inside the 1.7.2 pipeline (task says extend, never fork) | low |
| Effects entry list | Effects as a layer row with an "fx" badge | Per-effect block: tick, name, sliders, Move up/down/Remove | Different pattern, but the stack is visible, ordered and editable | low |
| Brand and menu row | Board top bar differs | Menu row File Edit View Media AI Tools Window Help present, AI button present, Image/Video/Music/Music Video pills | Matches the standing owner rules | none |
| Controls | Board tokens | Uses shared Button, Checkbox, Select, Slider from `../../ui` | Only the entry wrapper uses inline gap and border styles, with a `#444` fallback on `var(--border)` | low |

## UX table
| Check | Finding | Severity |
|---|---|---|
| Look-alike labels | The tab has a "Filter" select (colour looks, "None") above "Effect type" and "Effect" selects. "Filter" and "Effect" both read as filters. A user may not know which list adds blur. | low |
| Empty state | With no effects there is no hint of what happens after Add effect; the list is simply absent. Acceptable under the no-explanatory-paragraph rule. | low |
| Cap reached | "Add effect" is disabled at 16 entries (MAX_IMAGE_FILTERS) with no tooltip or reason. | low |
| Slider units | Values show as 0-100 ratios ("Radius 20", "Amount 40") with no unit. The angle shows ° and the seed shows an integer. Understandable but not self-explanatory. | low (tracked with the label item) |
| Duplicate controls | None. Reset edits and Show original are shared with the other tabs. | none |
| Priority tier | Add effect is the primary action and is full width. Move up/down/Remove are on every entry, which is a lot of buttons at 1366x768, but they fit with no clipping. | none |
| Keyboard and focus | The shared components provide focus, labels and test ids. Not verified in a harness here. | untested |
| Command registry / Ctrl K | No registry entry for adding an effect. The task adds nothing to exposed-commands.json (confirmed: no `image:` entries there). | note |
| Undo | No stack undo exists in Image Studio. Entries are reversible by untick, Remove and Reset. The builder recorded this as a deviation. | note |
| Error state | `cleanImageFilters` drops unknown or hostile entries, clamps values and caps at 16, so there is no error UI to review. | none |

## Acceptance checks
- Non-destructive stack entries: confirmed. `QuickEditStack.filters?` is an optional additive field applied in `applyQuickEdit` after colour, local and retouch. The shot shows the original-untouched line ("The original stays untouched; export makes a new file."). The UI lists every effect as a separate enabled/disabled entry.
- Shared components and tokens: confirmed (see the controls row for the one inline-style exception).
- Decoy deny: no new IPC channels or exposed commands were added. `src/main/imageStudio.ts` changes only the existing apply and budget path, so no new decoy-reachable surface exists. I did not run decoy tests.
- Shot content: the preview shows a real Gaussian blur plus swirl on a checkerboard, matching the two listed entries (radius 20, amount 40). The first-listed effect is applied first.

## MISSING / deferred (not failures)
- Desktops 2/3/4, other themes (Light, Gray, Pink, High contrast, Studio, Hardware) and 125/150/200% scales were not shot. The all-themes rule applies before manager SIGNOFF; I recommend the manager or the UI-polish batch cover it.
- Stack undo: Image Studio has none (existing design).

## Follow-ups
- No FIX or re-review Ids are needed. The four low items go to the visual-polish backlog (queue-hold, per the review-loop cap): rename "Filter" to "Colour look", add a cap tooltip, show slider units, and replace the inline entry style with a token class.
