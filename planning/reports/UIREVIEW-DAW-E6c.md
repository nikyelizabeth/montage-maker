# UIREVIEW-DAW-E6c — Tools > Performance… panel
Agent: claude-opus (independent reviewer; did not build this screen)
Result: done
Verdict: **FAIL** (3 medium, 6 low)

## Evidence read
- App shots (all Read): planning/app/shots/daw-e6c-performance-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png.
- Reference: planning/designs/concept/MixerV2.png (figure language), docs/spec/ux-guidelines.md rules as restated in CURRENT-RULES (help text behind "i", states, all themes, taskbar-safe), sibling Plugins dialogs (shared Dialog L / Button / SegmentedControl).
- Code (read-only): src/renderer/src/components/music/PerformancePanel.tsx, styles.css `.perf-*` (lines ~964–988), check planning/app/checks/daw-e6c-performance.mjs (1366x768 only, no scale option).
- No new shots taken: the check script has no state with dropout entries or many rows and no 125/150 % option, so the worst-case layout cannot be shot without changing it (Must-not-touch for this task) — moved to the fix task.

## What passes
- Priority tier Advanced (Tools menu + Ctrl K, Music/Music Video only); one sort control, no duplicate controls.
- Units: Buffer "480 samples (10.0 ms)", Rate "48.0 kHz", latency in ms with samples in the title, "% of an audio block" explained only behind the "i" (no paragraph in the panel).
- 9 core rows (audio thread + 8 workers) in two columns: summary, cores, sort row, 6-row table, Dropouts header, empty-state line and Close all inside the 768 px window in every theme; dialog inside the work area.
- All 7 themes readable: titles, figures, table header, borders, selected sort segment, HC outlines; no clipped or invisible text in any shot.
- Table uses real `<th scope>`; core bars have ProgressBar labels; axe 0 serious/critical (harness 19/19).
- Plugin name appears as a table row name ("MirageStubBusy on Audio 1") — this is the host's own text, not the plug-in's editor UI; acceptable.

## Differences
| # | Element | Reference | App | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Dialog width while figures update | Dialogs keep a stable size (ux-guidelines: no layout jumps) | Mirage shot (Engine "1 %") dialog spans x≈389–977; every other theme (Engine "<1 %") x≈385–981. Same content otherwise | Dialog width follows the summary text, so it changes as figures update twice a second (jitter of the whole dialog, incl. Close/✕ positions) | medium |
| 2 | "Sort by" control | Every control has a visible label; segmented controls elsewhere carry a caption (e.g. "Height S M L" in the track header behind the dialog) | `SegmentedControl label="Sort by"` renders no visible text; the row "Average · Peak · Latency · Name" sits right above the table header "Name · Kind · Average · Peak · Latency" | Reads as a second header/tab row; users cannot tell it sorts the table. Label is aria-only | medium |
| 3 | Worst-case layout at 1366x768 (task acceptance: "9 core rows do not push the table/log off-screen") | Must hold with many tracks and a filled log, also at 125/150 % | Only evidenced with 6 rows and an empty log at 100 %. CSS: table max 40vh (~307 px) + log max 30vh (~230 px) + header/summary/cores/sort/footer (~330 px) ≈ 870 px > 768 px | Unverified; by the CSS budget the log (or Close) is likely pushed below the dialog fold / nested scroll areas at 768 px with a busy project | medium |
| 4 | Audio thread bar at 1 % (mirage) | MixerV2 meters: green→amber→red by level | A short red/pink sliver at 1 % | Accent/red fill at low load reads as a warning; bars should use a neutral/ok tone below the busy threshold | low |
| 5 | "0 %" vs "<1 %" | Consistent rounding | Master "0 %", Worker 8 "0 %" (mirage) next to "<1 %" rows | Two ways to say "idle"; fine if 0 means exactly no work, otherwise inconsistent | low |
| 6 | Core section heading | Sections named (Dropouts has a heading) | Cores list has only an aria-label "Load per core"; no visible caption | Small "LOAD PER CORE" caption like "DROPOUTS" would match | low |
| 7 | Figure typeface | MixerV2 readouts use the monospace figure font | Panel uses sans tabular-nums | Style choice; tabular-nums keeps columns aligned, acceptable | low |
| 8 | Row name weight per theme | Same hierarchy in every theme | Dark themes: names + Kind bold; Light: regular | Minor theme inconsistency | low |
| 9 | Clear (disabled, empty log) | Disabled state visibly different from enabled | Light: clearly dimmed; dark themes: muted grey similar to normal ghost text; no shot of the enabled state | Disabled vs enabled not evidenced in dark themes | low |

## MISSING (with stated reason)
- Dropout log with entries / overload badge in a shot: covered by test/perfPanel.test.tsx (jsdom), unreachable with the busy stub in the harness (DAW-E6c report). Accepted, but item 3 needs a seeded state for the layout check.
- 125/150 % scale shots: check script is 1366x768 at 100 % only. Moved to the fix task (item 3).

## Follow-up
- Fix task: planning/queue/35651a-FIX-DAW-E6c-review.md (items 1–3 + cheap lows 4–6). Lows 7–9 not required. Review-loop cap: no second UIREVIEW round.
- No product code changed, no tests run (review only).
