# UIREVIEW-R12b-multiband — Multiband compressor editor

Agent: claude-opus
Result: done
Verdict: **PASS** (one medium difference found and fixed in this task; remaining items low, held)

Journey status: Music Studio mix → Effects on a track → Multiband compressor → export: works end to end (harness 18/18 at both sizes; export 60 Hz −21.27 dB, 5 kHz −0.000 dB; live GR −24 dB; 5 bands + Ctrl Z one step).

## What was reviewed
No board exists for this editor; reviewed against docs/spec/ux-guidelines.md and the other built-in effect editors (De-esser help shot `docs/help/music/images/strip-de-esser.png`). Builder report: planning/reports/R12b-multiband.md; the editor already went through one fix round (FIX-R12b-combined cp2: frequency axis + crossover labels, one row per band, fixed GR side column), so per the review-loop cap any further non-blocking polish is held, not queued.

Shots read (Read tool, both images per comparison):
- `planning/app/shots/strip-multiband-mirage-1366x768.png`, `-light-1366x768.png` (before and after fix), `-hc-1366x768.png`, `-hc-1440x900.png`
- `strip-multiband-gr-1366x768.png` (live GR −24.0 dB), `strip-multiband-gr-mirage-1440x900.png`, `strip-multiband-gr-light-1366x768.png`
- `strip-multiband-5bands-mirage-1366x768.png`, `strip-multiband-tab-1366x768.png`
- comparison editor: `docs/help/music/images/strip-de-esser.png`

## Checks (real output)
- `planning/hw.ps1 check planning/app/checks/strip-multiband.mjs 1366x768` — before fix: passAll true (18 PASS); after fix: passAll true (18 PASS).
- same at 1440x900 — before fix: passAll true; after fix: passAll true.
- `node --import ./test/ts-hooks.mjs --test test/multibandEditor.test.tsx` — tests 8, pass 8, fail 0 (includes the new assertion that crossover lines end above the tick labels).
- `npm run typecheck` — clean.
- `npm run build` — ok.
- `npm run docs:map:check` — reports MAP stale, but the regenerated diff only changes test/ folder counts (foundations 4→3, web 5→3, tests 1138→1135) from files that are dirty/missing in this working tree, not from this change (no file added/removed). Not committed; MAP left at HEAD content.

## Difference table (element | expectation | app | fixed / reason)
| Element | Expectation (ux-guidelines + other effect editors) | App | Severity | Status |
|---|---|---|---|---|
| Crossover lines vs axis ticks | Text never struck through by graphics | 150 Hz crossover line ran through the "100 Hz" tick, 1.5 kHz line through "1 kHz" (default crossovers sit right next to the ticks) at both sizes, all themes | medium | **fixed**: `multibandVisual.tsx` crossover lines end at `AXIS_Y - 15` (clear gap above the tick row); unit test asserts it; re-shot at 1366x768 + 1440x900, Read light + HC shots: labels clean |
| Band drawing | log 20 Hz–20 kHz, crossovers labelled, per-band gain line, ratio / "off" labels | present; 100 Hz / 1 kHz / 10 kHz ticks; labels alternate rows | — | ok |
| GR meter | shared GR meter, live while playing, drawing width stable | −24.0 dB live; width 387 px with and without value | — | ok |
| Bands 3/4/5 | shared segmented control, one undo step | segmented, Ctrl Z returns 3 bands | — | ok |
| Unused controls | only crossovers/bands in use shown | 20 controls at 3 bands, 32 at 5 | — | ok |
| Row grouping | grouped, scannable | general row, Crossovers row, Band 1..n rows with head labels and dividers | — | ok |
| Look-ahead label | same small muted label style as "Bands"/"Mode" above choices | "Look-ahead" uses the larger knob-label style above a select, while "Bands" uses the small muted style | low | held (polish; consistent with the select pattern used elsewhere) |
| General row head | every row headed like the others | general row has no head text | low | held (it is the top row with the drawing; matches other editors which have no heads) |
| Per-theme GR shots | each theme shows a live value | per-theme `-gr-<theme>` shots show −0.0 dB / "–": the playhead is past the 6 s clip after the first 5 s play (harness, not product); the first GR shot shows −24.0 dB | low | held (harness evidence only) |
| Themes | readable in all 7 themes | mirage, studio, hardware, light, gray, pink, HC shot at both sizes; read mirage/light/HC: text, knobs, lines, focus visible | — | ok |
| Dialog fit | inside dialog at 1366x768 | "editor inside the dialog" PASS; dialog scrolls | — | ok |

## Usability (checkpoint 2)
- **32 knobs at 5 bands:** already grouped one row per band (Band 1..5, 5 controls each) plus a Crossovers row, so the 32 controls read as 7 short rows rather than one grid. A band selector is **not needed**; it would hide four bands' settings and add a mode. At 1366x768 the drawing scrolls out of view while editing Band 4/5 (low; the drawing is read-only and the values are on the knobs). Verdict: grouping adequate.
- **Keyboard:** real-key Tab walk Bands → Look-ahead → Output → Dry/wet → Crossovers x1, x2 → Band 1 (5) → Band 2, never going back a row; focus ring visible on every stop (harness check PASS, `strip-multiband-tab-1366x768.png` shows the ring on Ratio). The Bands segment gets the first stop with a ring.
- Command registry / Ctrl K: the editor is opened from the existing strip chip / insert list (no new command surface); unchanged.

## Verdict
PASS. The only medium difference (tick labels struck through by crossover lines) is fixed and re-verified in this task (the task Owns the multiband renderer files). No fix task queued (review-loop cap: this editor already had its fix round; remaining items are low).

## Commits
- see CODEX-LOG line / git log (`UIREVIEW-R12b-multiband: ... (Claude)`)

## Files changed
- `src/renderer/src/components/music/fx/multibandVisual.tsx` — crossover lines end above the axis tick row.
- `test/multibandEditor.test.tsx` — assertion that crossover lines clear the tick labels.
- `docs/help/music/images/strip-multiband.png` — refreshed from `strip-multiband-light-1366x768.png` (after fix).
- `planning/app/shots/strip-multiband-*` — re-shot.

## Follow-ups / not done
- Low, held for visual polish: Look-ahead label style, per-theme GR harness shots after the clip end (rewind before each theme's play), drawing scrolls out of view at 5 bands on 1366x768.
- Deviation: the template says reviewers do not change product code; the task's Owns explicitly include `src/renderer/**/music/**/multiband*`, and a second fix round is capped, so the one-constant fix was made here with its test.
