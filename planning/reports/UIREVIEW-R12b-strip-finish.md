# UIREVIEW-R12b-strip-finish — De-esser editor + "De-ess" strip chip

Agent: claude-opus
Result: done
Verdict: **FAIL** (0 high, 1 medium, 4 low). One fix task queued: planning/queue/3712b1a-FIX-R12b-strip-finish-review.md (review-loop cap: no second UIREVIEW).

Target: no board; the existing built-in effect editor (Compressor editor in the same "Effects on <track>" dialog) and docs/spec/ux-guidelines.md.

## Shots read (all 14, plus comparison)
- planning/app/shots/strip-de-esser-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png (7)
- planning/app/shots/strip-de-esser-{mirage,studio,hardware,light,gray,pink,hc}-1440x900.png (7)
- Comparison: planning/app/shots/fx-dyn-time-compressor-mirage-1366x768.png (Compressor editor, same dialog). No saturation editor shot exists in planning/app/shots.
- Code read for the readout: src/renderer/src/components/music/fx/FxVisual.tsx (`deEssReadout`, `GrMeter`, `FxVisual`).

## What is good
- Same dialog, same insert row, Presets / A / Reset bar, shared knobs with mono value readouts, shared segmented control and switch: consistent with the Compressor editor.
- Fits at 1366x768 without scrolling (dialog body ends above Sends; Plugins.../Close visible).
- All 7 themes: labels, values, knob pointers, Split/Wideband selection, Listen switch and readout readable; HC has strong outlines; Light knobs/track visible.
- Mixer strip chip "De-ess" readable in every theme at both sizes (Voice strip, EFFECTS row).
- No duplicate controls; Mode and Listen are distinct controls with distinct looks.

## Differences
| # | Element | Expected (Compressor editor / ux-guidelines) | App | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Live reduction indicator | Dynamics editors show a live gain-reduction meter (Compressor: "GR" meter beside the transfer curve, `GrMeter` in FxVisual). A de-esser is tuned by watching how much it cuts on the "s" sounds. | Only a static sentence (`deEssReadout`); FxVisual's `deEsser` branch ignores `grDb`. Nothing moves while audio plays. | User cannot see whether/how much the de-esser is working without Listen; inconsistent with the Compressor in the same dialog. | **medium** |
| 2 | Readout sentence wording | Short readout in plain words (ux-guidelines; owner "help text stays out of the way") | "Over -30 dB above 6.0 kHz: turns the highs from 6.0 kHz down by up to 6.0 dB" | "Over -30 dB above 6.0 kHz" reads awkwardly and repeats three knob values verbatim; long for a working-UI line. | low |
| 3 | Frequency value format | Same number format in knob value and readout | Knob "6 kHz", readout "6.0 kHz" | Inconsistent precision for the same value. | low |
| 4 | Second-row alignment | Compressor puts secondary controls in a clear grid (Key input group, Detector group, Dry/wet aligned to columns) | Mode group under Frequency/Threshold, Listen floats between Range and Release columns with no group label, Dry/wet under Release | Listen is not aligned to a knob column and has no caption like "Mode" has; row looks unbalanced. | low |
| 5 | Keyboard/focus | Tab to Mode, Left/Right switches Split/Wideband, Space toggles Listen, visible focus ring | Not exercised by planning/app/checks/strip-de-esser.mjs (no key steps, no focus shot) | Unverified (shared controls are likely fine). | low |

UX questions from the task:
- Is "Listen" clear? Acceptable (common term in de-essers); it needs a tooltip such as "Hear only what the de-esser detects" — fold into the fix (covered by #4 caption/tooltip).
- Is the readout in the right place? Yes (shared visual slot, same as the Compressor curve; manager decision). The issue is its content (#1, #2), not its position.
- Priority tier: Frequency/Threshold/Range primary, Release/Mode/Listen/Dry-wet secondary — all on one panel is fine at this size.

## Not done / follow-ups
- Fix task: planning/queue/3712b1a-FIX-R12b-strip-finish-review.md (all 5 rows).

## Re-promotion note (2026-11-20, claude-opus)
Task re-promoted after completion. Review commit f26317b86 and fix commit 4ea24935f (FIX-R12b-strip-finish-review, all 5 rows) are both on HEAD. Confirmed in source: `FxVisual.tsx` `DeEss` renders `<GrMeter grDb={grDb} />` beside the readout (line 102), `deEssReadout` uses `formatParam` (line 90). Re-run `node --import ./test/ts-hooks.mjs --test test/stripDeEsserEditor.test.tsx`: `tests 6, pass 6, fail 0`. Review-loop cap: no second UIREVIEW, no new fix task, no code change. Agent: claude-opus. Result: done.
