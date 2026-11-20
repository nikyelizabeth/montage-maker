# UIREVIEW-R12b-EP2-modulation — Modulation dialog (Mixer › Modulation…)

Agent: claude-opus
Result: done
Verdict: **FAIL** (2 high, 5 medium, 5 low) → fix task `planning/queue/3712d1a-FIX-R12b-EP2-modulation-review.md` + review `3712d1b` queued.
Re-promoted 2026-11-20 (claude-opus): already complete — review 0ed8528a2, fix efb7d9303 and final review c9851d005 (PASS) are on HEAD (`git merge-base --is-ancestor c9851d005 HEAD` exit 0); low leftovers in queue-hold/3712d1c. No new review, no fix task, no code change. Manager: delete the stale copies planning/queue/3712d1a-FIX-R12b-EP2-modulation-review.md and planning/queue/3712d1b-UIREVIEW-FIX-R12b-EP2-modulation-review.md (both already done) so they are not re-promoted.

## Journey status
Music studio › Mixer › Modulation: open, add, pick a target, set depth, close — works at both sizes with mouse and keyboard (no crash, no data loss). The Step sequence card and every multi-slider grid are visually broken (labels and values collide), and the dialog grows a horizontal scrollbar, so the Step-sequence and Envelope journeys are usable only with effort.

## Evidence (all read by the reviewer)
- Builder shots: `planning/app/shots/mixer-modulation-{mirage,studio,hardware,light,gray,pink,hc}-{1366x768,1440x900}.png`, `mixer-modulation-empty-mirage-*` (read: mirage/light/hc/hardware/gray 1366, pink/studio 1440, empty 1366).
- Review harness (new): `planning/app/checks/uireview-mixer-modulation.mjs` — project with 4 modulators (LFO following the tempo with 2 targets, Envelope triggered by a MIDI track with one live and one **removed** target, 16-step sequence, MIDI source CC 74). `hw.ps1 check … 1366x768` and `… 1440x900`: **passAll** both (8/8 checks each):
  - `PASS four cards (LFO, Envelope, Steps, MIDI)`; `PASS dialog inside the window, list scrolls` (1366: dialog 620×621 at 373,74, list 446/1186 px; 1440: 620×680, list 505/1186); `PASS envelope trigger "Notes on Keys", MIDI signal CC`; `PASS Tab stays inside the dialog (18 presses)` (all 18 with a visible ring); `PASS ArrowRight on Depth moves it {"before":"25","after":"27"}`; `PASS Esc closes the dialog {"open":false,"focus":"mixer-modulation"}`.
  - Measured range-bar widths (both sizes, identical): **Depth 32 px** (−100..100 %), **Step 1–16 32 px**, Controller 39 px (0..127), Phase 61, Attack/Decay 60, Sustain 54, Release 51.
  - Focus on open: the Type select (ring visible). Esc returns focus to the Mixer "Modulation…" button.
- Shots (new, read): `uireview-mixer-modulation-{top,envelope,steps,midi,keyboard-focus}-mirage-{1366x768,1440x900}.png`, `uireview-mixer-modulation-steps-{studio,hardware,light,gray,pink,hc}-{size}.png` (read: top/envelope/steps/midi/keyboard mirage 1366, steps light 1366, steps hc 1440). JSON: `uireview-mixer-modulation-{size}.json`.
- Neighbour: Memory locations dialog (`parity-mix-pro-memory-1366.png`): same Dialog shell, title, ×, no backdrop — the Modulation dialog is consistent with it.

No board exists for this dialog; judged against docs/spec/ux-guidelines.md, the shared ui components and the Memory locations dialog.

## Difference table
| # | Element | Expected (guidelines / shared components) | App | Severity |
|---|---|---|---|---|
| 1 | Step sequence card: step sliders (`.mod-steps`, 110 px columns) | Each step readable and adjustable; label, bar, value do not collide | "Step 1" wraps to two lines; each value runs into the next label ("0%Step 2", "33%Step 3", "67%Step 4"); "100%" clipped at the list's right edge; 32 px bars. Same in all 7 themes and both sizes | **high** |
| 2 | `.mod-list` horizontal scrollbar | Content fits the 620 px dialog; vertical scroll only | A horizontal scrollbar appears under the list as soon as a Step sequence card (or any card wider than the list) is present — in every 4-card shot at both sizes | **high** |
| 3 | Depth slider in target rows | A usable bar for −100..100 % (Logic/Ableton users drag depth constantly) | 32 px bar: ≈6 % per pixel, the thumb covers half the bar; Controller 39 px for 0..127 | medium |
| 4 | Removed target label | Plain-language name of what was removed | "Removed parameter (insertParam)" — internal prop id shown to the user, and truncated with an ellipsis in the name column | medium |
| 5 | Envelope settings grid | Label, bar and value grouped per control | Attack/Decay/Sustain/Release are label-beside sliders in 150 px cells: "10 ms" sits against "Decay", "60%" against "Release"; at a glance the values belong to the wrong control | medium |
| 6 | Two "Remove" buttons per card (modulator header + each target row) | Look-alike buttons with different scope need distinct text (ux-guidelines: one clear verb per action) | Both read "Remove" in the same style; only the tooltip says which removes the whole modulator | medium |
| 7 | Target row label alignment | One label convention per row | "Depth" label beside its bar, "Response" label above its select, the parameter name centred: three baselines in one row (both sizes) | medium |
| 8 | Speed/Phase sliders in the LFO grid | Same column width as the selects | Speed 65 px, Phase 61 px bars with the value far to the right ("0%" floats under Rate) | low |
| 9 | Empty state | Compact | ~40 px of empty space under the empty-state line | low |
| 10 | Value font | Shared Slider value style | Monospace "LCD" digits (slashed 0) — consistent with the transport and mixer, OK | low (no change) |
| 11 | Badge next to the name ("LFO", "Envelope", "Steps", "MIDI") | — | Repeats the card name for LFO ("LFO 1" + "LFO"); harmless | low |
| 12 | Card header switches On / Bipolar | Shared Switch | Correct, readable in all 7 themes incl. HC (off-state thumb visible in light and HC) | low (no change) |

## UX table (usability, priority tier, access)
| Check | Finding | Severity |
|---|---|---|
| Discoverable | Mixer Add row "Modulation…" + Ctrl K `music.modulation` (advanced tier). Appropriate tier; no second entry point | OK |
| Can a Logic/Ableton user find depth, rate, shape, picker? | Shape/Rate/Cycle selects are clear. Depth is findable but too small to drag precisely (#3). "Modulate › Add a parameter…" picker is found at the bottom of each card — OK | medium (#3) |
| Keyboard | Focus starts on Type; Tab walks Add → On → Bipolar → Remove → Shape → Rate → Cycle → Phase → Depth → Response → Remove → … in visual order, all with a visible ring, never leaves the dialog; arrows move Depth (1 % per press); Esc closes and returns focus to "Modulation…" | OK |
| 3+ modulators | List scrolls vertically inside the dialog, dialog stays inside the window at 1366×768 — but a horizontal scrollbar too (#2) | high (#2) |
| Removed target | Status line under the row is clear ("The parameter this modulator drives was removed. The assignment is kept but not played."); the row name is not (#4) | medium (#4) |
| Themes | Mirage, Studio, Hardware, Light, Gray, Pink, High contrast: text, switches, sliders and borders readable in all; defects #1/#2 identical in every theme | OK |
| Honest UI | Audio follower not offered (does not play yet); plugin parameters beyond dry/wet not pickable — consistent with the manager decisions | OK |
| Accessibility | Every control has a label (Slider/Select/Switch labels, aria-labels on groups and lists) | OK |

## Recommendations for the fix (in the fix task)
- Step values: lay the steps out as a compact step editor — label above (or "1".."16" only), full-width bar, value under or in the tooltip; or a vertical-bar row. No overflow at 620 px.
- Remove the horizontal overflow of `.mod-list` (min-width: 0 on grid children / `overflow-x: hidden` only after the content fits).
- Target row: name on its own line (full width, no ellipsis for normal names), then Depth (bar ≥ 140 px) | Response | Remove on one aligned row with the same label convention.
- Removed-target name: plain words from the prop ("Removed effect parameter", "Removed plugin parameter", "Removed effect dry/wet") — no internal ids.
- Envelope/LFO grids: sliders take a full grid cell with label above or a wider cell so values sit next to their own bar.
- "Remove" in the header → "Remove modulator"; target row keeps "Remove" (or an × icon button with aria-label "Stop modulating <name>").

Agent: claude-opus
