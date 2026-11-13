# FIX-DAW-E6c-review — Tools > Performance… panel review fixes
Agent: claude-opus
Result: done

Journey status: Music Studio "find what causes dropouts" stage unchanged and still passing (panel opens, figures, sort, log, Close); no journey regressed.

## What / why
Fixes the 3 medium differences and the 3 cheap lows from planning/reports/UIREVIEW-DAW-E6c.md.
- **#1 stable width**: the dialog shrank to its content (Dialog L sets only max-width inside a centring grid), so it followed the summary text. Now `.ui-dialog:has(> .ui-dialog-body > .perf-panel)` gets `width: min(760px, 100vw - 2 x space-6)` (styles.css; no App.tsx edit). Figure columns also have a fixed width (5.5em).
- **#2 visible "Sort by"**: shared `SegmentedControl` gets a `showLabel` option (ui/Tabs.tsx + ui.css `.ui-segmented-field/.ui-segmented-label`, muted xs like "Height"). The caption is aria-hidden; the tablist's accessible name stays "Sort by". The "i" stays beside it. Documented in docs/design-system/PATTERNS.md.
- **#3 worst case**: the dialog body is a flex column; summary, cores, sort row, Dropouts header and Close are fixed-size; the table (min 7.5rem) and the dropout log (min 5.5rem) are the only parts that shrink, and each is its own scroll area (`role=region`, `tabIndex=0`, named "CPU per track and plugin" / "Dropout log"). The 40vh/30vh max-heights are gone, so the dialog itself never scrolls and nothing is hidden below a fold.
- **#4** core bars use `--ok` below BUSY_LOAD (70 %) and `--warn` at or above it (class `is-busy`); the figure beside the bar still carries the value.
- **#5** rounding rule kept and documented: "<1 %" = some work, "0 %" = exactly none (cpuPercent already did this); stated in the "i" tip and in the help page.
- **#6** visible "Load per core" heading (same `perf-h` style as "Dropouts"); the list section is labelled by it.
- Test hook: `window.__mmPerf = { apply, get }` in store/perf.ts (same pattern as `__mmSel`). It feeds notices through the store's own validator + classifier and only touches this window's runtime figures. Used by the check to fill the dropout log for the layout shot.

## Touched modules
src/renderer/src/components/music/PerformancePanel.tsx, src/renderer/src/store/perf.ts, src/renderer/src/ui/Tabs.tsx (SegmentedControl), src/renderer/src/ui/ui.css, src/renderer/src/styles.css (.perf-*), test/perfPanel.test.tsx, planning/app/checks/daw-e6c-performance.mjs, docs/help/music/performance.md + 3 images, docs/design-system/PATTERNS.md, docs/MAP.md (regenerated).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/perfPanel.test.tsx`: tests 4, pass 4, fail 0. The new test checks: visible "Sort by" caption (aria-hidden, tablist aria-label unchanged), "Load per core" heading, busy tone only at 75 % (not 20 % / 0 %), "0 %" for exactly no work, and both scroll regions with tabindex 0.
- `npm run typecheck`: ok (tsc --noEmit, no output).
- `npm test`: tests 4106, pass 4103, fail 0, skipped 3.
- `npm run build`: ok (electron-vite build, main/preload/renderer built).
- `npm run docs:map:check`: stale at first (inventory digest only), regenerated with `npm run docs:map`.

## In-app checks
- `npm run harness:perf` (1366x768, 100 %): **25/25 passed**. New checks: visible "Sort by"; worst case 21 rows; dropout log seeded with 5 entries; dialog width w0=760, while showing "Engine ! 95 % · 15 device · 5 late blocks" 760, live again 760; Close, Dropouts header, summary, cores + heading, sort row and the first table row are inside the window, dialogScrolls=false; table 209 px and log 192 px both scroll and both take focus (tabIndex 0).
- `npm run harness:perf -- --dpr=1.5` (1366x768 at 150 %): **26/26 passed**. Same checks plus axe in the worst case with a filled log: 0 serious/critical. At 150 % the live report replaced the seeded summary within 60 ms, so the "! 95 %" width state is evidenced by the 100 % run.
- Shots (all Read): planning/app/shots/daw-e6c-performance-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png, daw-e6c-performance-worst-mirage-1366x768.png, daw-e6c-performance-worst-mirage-1366x768-150.png, daw-e6c-performance-worst-light-1366x768.png. I opened mirage-worst, mirage-worst-150, light, hc and light-worst to compare the dialog edges and labels. The other theme shots come from the same run and the same CSS.

## Difference table
| # | Element | Reference | App (now) | Status |
|---|---|---|---|---|
| 1 | Dialog width | Stable size (ux-guidelines) | x 303–1063 (760 px) in light ("<1 %") and hc ("1 %"); harness 760/760/760 across idle, "! 95 %" + large counts, and live again | fixed |
| 2 | Sort by | Visible caption like "Height" | "Sort by" muted xs before the pills in every theme shot; "i" beside it; aria name unchanged | fixed |
| 3 | Worst case at 1366x768 (100/150 %) | Summary, cores, sort, first rows, Dropouts header, Close visible; no nested scroll trap | 21 rows + 5 log entries: all visible, dialog does not scroll, table and log are separate focusable regions (shots worst-*) | fixed |
| 4 | Core bar tone | Neutral/ok below busy | green (`--ok`) sliver at 1 %; amber (`--warn`) at 70 % or more (jsdom) | fixed |
| 5 | 0 % vs <1 % | One rule | "<1 %" = little work, "0 %" = none, stated in the "i" tip + help | fixed (documented) |
| 6 | Cores caption | Named section | "LOAD PER CORE" heading like "DROPOUTS" | fixed |
| 7 | Monospace figures | MixerV2 | sans tabular-nums | left (manager: out of scope) |
| 8 | Row weight per theme | Same hierarchy | unchanged | left (manager: out of scope) |
| 9 | Disabled Clear contrast | Evidence | unchanged; enabled Clear now visible in the worst shots next to disabled in the theme shots | left (manager: out of scope) |

## Deviations / decisions
- Codex decision: width set by a `:has()` rule in styles.css instead of a className on the UiDialog in App.tsx, so the change stays inside the panel's styles (Owns).
- docs/design-system/PATTERNS.md (not in Owns) gets one line for the new shared `showLabel` option, as the platform-fit rule asks for shared-component changes to be documented.
- "150 %" follows the harness convention (MM_TEST_DPR=1.5 with the same 1366x768 CSS window), as in qa:ui.
- The dialog shows a focus outline in the worst shots because the check returns focus to the dialog after testing the scroll regions.

## Follow-ups
None. The review-loop cap applies, so there is no second UIREVIEW. Lows #7–#9 stay out of scope by manager decision.
