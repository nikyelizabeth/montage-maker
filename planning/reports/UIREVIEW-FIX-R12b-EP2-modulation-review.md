# UIREVIEW-FIX-R12b-EP2-modulation-review — Modulation dialog, final review round

Agent: claude-opus
Result: done
Verdict: **PASS** — all 2 high + 5 medium findings of UIREVIEW-R12b-EP2-modulation are fixed; no regressions. 2 low leftovers → `planning/queue-hold/3712d1c-POLISH-modulation-dialog.md`. Review cap reached (last round).

## Journey status
Music studio › Mixer › Modulation…: open, add LFO/Envelope/Step sequence/MIDI source, pick targets, set depth, edit 16 steps, remove, close — works at 1366x768 and 1440x900 with mouse and keyboard, no crash, no data loss. Previously the Step sequence and Envelope journeys could only be used with effort; now they are fully usable.

## Evidence (all run and read by the reviewer)
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-mixer-modulation.mjs <size>` (desktop mode):
- **1366x768: passAll** (13/13 PASS). Dialog `[373,74,620,621]` inside the 1366x768 window; list `clientW 571 = scrollW 571` (no horizontal overflow), vertical `461/1429`; bars: Depth 275 px ×6, Controller 328, Phase 139, Attack 139, Decay 132, Sustain 139, Release 132, Step 1–16 91 px each; `collide 0, clipped 0, wrapped 0`; Tab walk 18 presses all `in|ring`; `ArrowRight on Depth {"before":"25","after":"27"}`; `Esc closes the dialog {"open":false,"focus":"mixer-modulation"}`.
- **1440x900: passAll** (13/13 PASS). Dialog `[410,110,620,680]`; list `clientW 571 = scrollW 571`, vertical `520/1429`; same bar widths and `collide 0, clipped 0, wrapped 0`; same Tab/arrow/Esc results.
- Shots read: `uireview-mixer-modulation-{top,envelope,steps,midi,keyboard-focus}-mirage-1366x768.png`; `…-steps-{light,hardware,gray}-1366x768.png`; `…-steps-{hc,pink,studio}-1440x900.png`; builder empty state `mixer-modulation-empty-mirage-1366x768.png`.

No board exists for this dialog; judged against docs/spec/ux-guidelines.md, the shared components and the first review.

## Difference table (finding | before | after | fixed?)
| # | Finding | Before (UIREVIEW-R12b-EP2-modulation) | After (this round) | Fixed? |
|---|---|---|---|---|
| 1 (high) | Step sequence sliders | "Step 1" wrapped; values ran into the next label ("0%Step 2"); "100%" clipped; 32 px bars | 4×4 grid, label above each step on one line, 91 px bar, value beside its own bar; "100%" fully visible in the 4th column; harness `collide 0, clipped 0, wrapped 0`; identical in all 7 themes and both sizes | **yes** |
| 2 (high) | Horizontal scrollbar in `.mod-list` | Horizontal scrollbar whenever a Step card was present | `scrollW 571 = clientW 571` at both sizes; no horizontal bar in any shot; vertical scroll only | **yes** |
| 3 (medium) | Depth / Controller bar width | Depth 32 px, Controller 39 px | Depth 275 px, Controller 328 px (harness `>= 140 px` PASS); ArrowRight still 25→27 % | **yes** |
| 4 (medium) | Removed target label | "Removed parameter (insertParam)", truncated | "Removed effect parameter" on its own full-width line + the plain status line under the row | **yes** |
| 5 (medium) | Envelope grid values beside wrong control | "10 ms" against "Decay", "60%" against "Release" | Attack/Decay/Sustain/Release: label above, value directly right of its own bar with clear gap before the next column (envelope shot) | **yes** |
| 6 (medium) | Look-alike "Remove" buttons | Both read "Remove" in the same style | Header: bordered "Remove modulator" (tooltip "Remove this modulator (the parameters go back to their automation)"); target row: quiet "Remove" with aria-label "Stop modulating <name>" | **yes** |
| 7 (medium) | Three label baselines in target row | Depth label beside, Response above, name centred | Name on its own line; Depth and Response labels both above their controls on one baseline; Remove aligned with the Response select | **yes** |
| 8 (low) | Speed/Phase bars short, value floats | Phase 61 px | Phase 139 px, value beside the bar | yes (bonus) |
| 9 (low) | Empty-state spacing | ~40 px empty under the hint | ~35 px still (empty shot) | no → polish 3712d1c |
| 11 (low) | Badge repeats card name ("LFO 1" + "LFO") | present | still present | no → polish 3712d1c |

## Regressions checked
| Check | Result |
|---|---|
| Keyboard walk | Focus starts on Type; Tab: Add modulator → On → Bipolar → Remove modulator → Shape → Rate → Cycle → Phase → Depth → Response → Remove (Stop modulating …) → … in visual order, every stop `in|ring`, never leaves the dialog (keyboard-focus shot shows the ring + tooltip on "Remove modulator") | OK |
| Esc | Closes, focus returns to the Mixer "Modulation…" button | OK |
| List scroll | Vertical only, dialog inside the window at both sizes | OK |
| 7 themes (Steps card) | Mirage, Studio, Hardware, Light, Gray, Pink, High contrast: labels, bars, thumbs, values, switches and borders readable; no clipping; HC border/focus visible | OK |
| Honest UI / labels | Envelope trigger "Notes on Keys", MIDI signal "Controller (CC)", removed-target notice unchanged | OK |

## UX notes
- Priority tier unchanged (Mixer "Modulation…" + Ctrl K, advanced tier); one entry point.
- Logic/Ableton users can now drag Depth precisely (≈0.7 %/px instead of ≈6 %/px).
- Envelope grid leaves the third column of the second row empty (Sustain, Release) — reads fine, not a finding.

## Leftovers
- Low only: `planning/queue-hold/3712d1c-POLISH-modulation-dialog.md` (empty-state spacing, badge repetition). No high/medium left, so no fix task.

## Notes
- Re-promoted 2026-11-20 after completion (claude-opus): review c9851d005 is on HEAD (`git merge-base --is-ancestor` exit 0). Re-ran `planning/hw.ps1 check planning/app/checks/uireview-mixer-modulation.mjs 1366x768` on current develop (dialog since touched by R14 picture modulation and lane-B polish 700f00aa4): **passAll, 13/13 PASS** (`scrollW 571 = clientW 571`, Depth 275 / Controller 328 / Step 91 px, `collide 0, clipped 0, wrapped 0`, Tab 18 stops `in|ring`, ArrowRight 25→27, Esc closes with focus on `mixer-modulation`). Re-read steps + envelope mirage shots: no regression; the kind-badge repetition (#11) is already gone via 700f00aa4, so queue-hold/3712d1c may be partly/fully done — manager to check before re-queuing it. Harness notice list shows the removed-target text twice because of nested DOM text; the shot shows one notice. Verdict unchanged: PASS. Refreshed 1366x768 shots/json committed. No new task (review cap), no code change.
- Review only; no product code changed. The working tree had pre-existing unrelated dirty planning files (shots/checks from other tasks); they were not committed.

Agent: claude-opus
