# UIREVIEW-R12b-input-presets

Agent: Claude (reviewer; built nothing in this screen)
Result: done
Verdict: **FAIL** (5 medium, 3 low). Fix task queued: `planning/queue/3619r41a-FIX-R12b-input-presets-review.md`.

## Journey status
Music Studio recording journey unchanged: Labs off hides Band setup entirely (verified); Labs on opens the dialog and creates tracks. No regression seen.

## Method
No concept board exists, so the review used `docs/help/music/input-presets.md`, `planning/reports/R12b-input-presets.md` and the UX philosophy addendum. Harness: `planning/app/checks/uireview-r12b-input-presets.mjs` (null audio device with 4 inputs, `labs.inputPresets` set through `montage.labs.flags`), run via `planning/hw.ps1 check`, desktop mode. Shots Read: `planning/app/shots/uireview-r12b-{strip,dialog-mirage,dialog-light,dialog-hc,saved-mirage,created-mirage}-{1440x900,1366x768}.png` (strip, light and hc dialog shots at 1366 were taken but only 1366 mirage, 1440 light, 1440 hc and 1440 created were opened). Not shot: gray/pink/studio/hardware themes, 125/150/200% scales, a real multi-input device (null device only, meters stay empty).

## Check output (verbatim excerpts)
```
1440x900: PASS Labs off: no Band setup button / PASS Labs on: Band setup button present 1
PASS dialog inside viewport {"x":319,"y":265,"w":802,"h":371}   PASS grid no horizontal scroll
PASS pair merges two monos {"rows":3,"ch":["1+2","3","4"]}      PASS create tracks {"note":"Created 3 tracks from inputs."}
PASS Escape closes dialog
1366x768: ALL PASS (same checks; dialog x:282 y:199 w:802 h:371, clipped controls: [])
```
(The 1440 and 1366 runs had to be separate invocations: a second `startFresh` in the same process failed at the hub click. Harness quirk, not a product finding.)

## Differences / usability table
| # | Area | Finding | Sev |
|---|------|---------|-----|
| 1 | Colour column | Select shows raw hex `#e5484c`, text clipped by the 7rem column; no swatch, no colour name. Unclear label, unreadable in all themes. | medium |
| 2 | Monitor column | "Monitor off" is cut ("Monitor of") at both sizes. | medium |
| 3 | Pairing column | Button shows the action ("Stereo" on a mono row, "Mono" on a pair), so the row state is not visible; last row has a disabled "Stereo" with no reason. | medium |
| 4 | Command registry | Band setup is not registered in `src/shared/commands.ts`, so it is not in Ctrl K (CURRENT-RULES UI/UX). Only access point is the mixer button. | medium |
| 5 | Header text | "Map up to 4 inputs on **unknown**" (raw id as label); a long explanation paragraph sits in the working UI (rule: help text behind `?`). | medium |
| 6 | Create note | "Created 3 tracks from inputs." although existing tracks were renamed (4 audio tracks existed). | low |
| 7 | Discoverability | Band setup lives inside the collapsed "Tools: recorder, monitoring, ..." disclosure, next to Set up inputs / Set up stereo pairs (overlapping purpose); help page says "mixer recording strip" without naming the disclosure. | low |
| 8 | Arm column | "R ✓" cryptic, all rows armed by default. | low |

## What works
- Labs off: no Band setup button anywhere (verified). Labs on: button present and enabled once the recorder strip sees the device.
- Dialog inside the viewport at 1440x900 and 1366x768, no horizontal scroll, no clipped buttons/inputs except 1 and 2, focus lands on the first field inside the dialog, `aria-modal`, Escape closes, Close and primary action visible without scrolling.
- Mirage, light and high contrast all readable; focus ring visible in each (preset name field).
- Pair/unpair, save preset (note shown, preset appears in the list, Delete enabled), create tracks (tracks renamed to Input 1 / Input 3 / Input 4, one undo step state "Unsaved" shown).

## Not verified / open
- Real multi-input device and live meters (null device peaks are 0).
- Gray, pink, studio, hardware themes; 125/150/200% scales; synthetic Tab events did not move focus (informational: the key events are not real input, so tab order is untested).
- Pre-existing, not R12b: the recorder strip reads `deviceInputs` only at mount and push events arrive only while recording, so opening a device after the mixer mounted keeps "No audio input is open" until the strip remounts. Band setup inherits this. Recorded in the fix task as not fixed there.

## Manager: delete
None.

## Follow-ups
- `planning/queue/3619r41a-FIX-R12b-input-presets-review.md` (items 1-5, plus 6 and 7 if cheap). No second UIREVIEW queued: review-loop cap (CURRENT-RULES 2026-11-10 04:20); the fix task self-checks with shots.

Commit: see CODEX-LOG line.
