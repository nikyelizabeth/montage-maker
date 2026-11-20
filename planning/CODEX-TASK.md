## STATE (updated 2026-11-20 by claude-opus)
Last commit: 8bd11aab0 1.6.12 UIREVIEW-R12b-EP2-modulation re-promoted after completion (claude-opus)
Done: cp1-cp8 (fix efb7d9303 + final review c9851d005 PASS, both on HEAD; modulation.test.ts 17/17 re-run)
Next action: none; task done (re-promoted after completion, no code change)
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Overlap-ok: yes
Model: opus
Agents: claude-opus
Id: FIX-R12b-EP2-modulation-review
Release: 1.6.12
Lane: A
Size: small
Depends: UIREVIEW-R12b-EP2-modulation
Owns: src/renderer/**/music/**/modulat*, src/shared/music/modulation.ts (modTargetLabel text only), test/**/modulat*, docs/help/music/modulation*, docs/help/music/images/*modulation*, planning/app/checks/mixer-modulation*.mjs, planning/app/checks/uireview-mixer-modulation.mjs, planning/app/shots/*modulation*, planning/reports/FIX-R12b-EP2-modulation-review.md
Must-not-touch: stable checkout/data; runner/release scripts; native/**; src/shared/automation/**; the shared ui components (src/renderer/src/ui/**) unless a missing variant must be added to the library first (then add it there, not a one-off)
Patent: none known
Tests: npm run typecheck; test/modulation*.test.ts; harness planning/app/checks/uireview-mixer-modulation.mjs + mixer-modulation.mjs at 1366x768 and 1440x900; full npm test + npm run build before the last commit (CSS change rule)

# Goal
Fix the findings of planning/reports/UIREVIEW-R12b-EP2-modulation.md (Modulation dialog, Mixer â€º Modulationâ€¦). No board: follow docs/spec/ux-guidelines.md and the shared Dialog/Select/Slider/Switch components. Read the review report first.

## Checkpoints
1. **#1 high â€” Step sequence sliders.** Step label, bar and value never collide or clip at 620 px: e.g. label above ("1".."16" or "Step 1"), full-width bar, value beside/under its own bar; or a compact vertical-bar step row with values on hover/focus. Keyboard (Tab + arrows) keeps working per step. Done when the 16-step card shot at 1366x768 and 1440x900 shows no wrapped label, no value touching another label and no clipped "100%".
2. **#2 high â€” no horizontal scrollbar.** `.mod-list` scrolls vertically only with the 4-card review project. Done when the harness measures `scrollWidth <= clientWidth` for `.mod-list` (add the check) and the shots show no horizontal bar.
3. **#3/#7 medium â€” target row.** Parameter name on its own full-width line; Depth bar â‰¥ 140 px; Depth/Response/Remove on one row with one label convention. MIDI "Controller" bar â‰¥ 140 px too. Done when the harness bar-width list shows Depth â‰¥ 140 and Controller â‰¥ 140 at both sizes.
4. **#4 medium â€” removed target name.** modTargetLabel's fallback uses plain words per prop (e.g. "Removed effect parameter", "Removed effect dry/wet", "Removed plugin parameter", "Removed plugin dry/wet"); no internal ids; not truncated in the row. Done when a unit test in test/modulation*.test.ts asserts the label for a missing insertParam slot and the review shot shows it whole.
5. **#5/#8 medium/low â€” Envelope and LFO grids.** Each slider's value sits next to its own bar (no "10 ms Decay" collisions); Speed/Phase bars as wide as the select columns. Done when the envelope + top shots show each value beside its own bar.
6. **#6 medium â€” Remove buttons.** Header button reads "Remove modulator"; the target-row action stays visually distinct (text "Remove" or an Ã— icon button with aria-label "Stop modulating <name>"). Done when the shots show the two labels differ.
7. Re-shoot with `uireview-mixer-modulation.mjs` (both sizes, all 7 themes for the Steps card) and `mixer-modulation.mjs` (must stay passAll â€” exported audio checks), Read the shots yourself, put a before/after difference table in the report; refresh the help image in docs/help/music/modulation.md if the dialog changed visibly and regenerate offline help.
8. A new review `3712d1b-UIREVIEW-FIX-R12b-EP2-modulation-review.md` follows this task: it is already queued; do not queue another. Per the review-loop cap, any further minor polish goes to queue-hold.

## Manager decisions (from the review)
- Keep the dialog (no new panel); keep shared Slider/Select/Switch; layout changes only.
- Effect parameter labels keep the insert type id like the automation lanes; only the *removed* fallback text changes.
- Low items #9â€“#12 are optional; do them only if they fall out of the layout change.
