## STATE (updated 2026-11-20 by claude-opus)
Last commit: 6f993df97 1.6.12 UIREVIEW-R12b-G4-VCA-macros-fix re-promoted a third time (claude-opus)
Done: cp1, cp2 (review 0ed8528a2 FAIL -> fix efb7d9303 -> final review c9851d005 PASS, all on HEAD; leftover queue-hold/3712d1c polish)
Next action: none; task done (re-promoted after completion, no code change)
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-R12b-EP2-modulation
Release: 1.6.12
Lane: A
Size: small
Depends: R12b-EP2-modulation
Owns: planning/reports/UIREVIEW-R12b-EP2-modulation.md, planning/app/checks/uireview-mixer-modulation.mjs, planning/app/shots/uireview-mixer-modulation-*
Must-not-touch: stable checkout/data; runner/release scripts; src/** (review only: queue ONE fix task for high/medium findings)
Patent: none known
Tests: harness review check only (desktop mode)

# Goal
Independent UI review (template planning/templates/UIREVIEW-TEMPLATE.md) of the Modulation dialog opened from Mixer â€º Modulationâ€¦ (commits 04ba1c8be cp3a + the cp3b commit of R12b-EP2-modulation). There is no board for this dialog: judge it against docs/spec/ux-guidelines.md, the shared Dialog/Select/Slider/Switch components and the neighbouring Memory locations dialog. Shots: planning/app/shots/mixer-modulation-*-{1366x768,1440x900}.png (7 themes) + mixer-modulation-empty-mirage-*. Check usability (can a Logic/Ableton user find depth, rate, shape, the parameter picker), keyboard (Tab order, arrows on sliders, Esc closes), all 7 themes, both sizes, an Envelope / Step sequence / MIDI source card (the builder's shots show only an LFO), a target whose effect was removed (notice text), and a dialog with 3+ modulators (scrolling inside .mod-list).

## Checkpoints
1. Difference table + verdict in the report. Done when every visible element is listed with severity.
2. If high/medium: queue ONE fix task 3712d1a (+ review cap rule). Done when the file exists or the verdict is PASS.

## Manager decisions (builder)
- Modulation lives in a dialog opened from the mixer Add row and Ctrl K (`music.modulation`, advanced tier), not a new panel or lower-panel tab (no new navigation surface).
- The audio follower is not offered in the UI because it does not play yet; plugin parameters other than dry/wet are not pickable yet (both in 3712da).
- Sliders keep the shared label-beside-bar layout; in the grid they are bottom-aligned with the labelled selects.
- Effect parameter labels use the insert type id like the automation lanes ("lowpass Â· Frequency"): change both together or neither.
