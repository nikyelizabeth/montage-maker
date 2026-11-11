## STATE (updated 2026-11-11 by Claude)
Last commit: see git log (FIX-UIREVIEW-FIX-add-track-via-right-click)
Done: cp1 hint visible, cp2 menu shots + Esc, cp4 registry note, cp5 checks
Next action: none for this task; review 3481a12b21b follows
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Id: FIX-UIREVIEW-FIX-add-track-via-right-click
Release: next private build
Lane: A
Size: small
Depends: UIREVIEW-FIX-add-track-via-right-click
Owns: src/renderer/src/store/musicAddTrack.ts, src/renderer/src/components/music/Arrangement.tsx, src/renderer/src/components/music/AddTrackButton.tsx, src/renderer/src/styles.css (add-track hint/rows only), planning/app/checks/fix-add-track-via-right-click.mjs, planning/reports/FIX-add-track-via-right-click (shots), planning/reports/FIX-UIREVIEW-FIX-add-track-via-right-click.md
Must-not-touch: native/, edit model, baselines, planning/reports/fidelity/SIGNOFF.md

# Goal
Fix the findings in planning/reports/UIREVIEW-FIX-add-track-via-right-click.md (read its table first).

## Checkpoints
1. Empty-project hint "Right-click to add a track" must be visibly rendered in the empty Music arrangement at 1366x768 (currently blank in music-empty-hint-1366.png). Done when the shot shows the text and the harness asserts it is within the viewport with non-zero size and readable contrast.
2. Shoot the open right-click menu: header right-click and lane right-click, with the Add track â–¸ submenu open (1366). Done when the shots are in planning/reports/FIX-add-track-via-right-click/ and show all kinds (Audio, MIDI/Instrument, Drum/Pads, Bus, Return); Esc closes it (harness asserts).
3. Music Video: decide and apply one rule. Preferred (safest, consistent with owner rule): remove the in-list "+ Add track" row and the group-header "+" from the combined Video lanes and offer the same right-click Add track â–¸ (video tracks) while the toolbar/Timeline entry stays. If the Video add row must remain, record that decision in the report. Either way shoot Music Video with the Music lane list fully visible (scroll or taller viewport) proving no in-list add control.
4. Confirm the right-click menu entries call the shared command registry/model ops rather than separate handlers (note in report); rename the "Start your song" strip text when tracks already exist (or hide it) if cheap.
5. Run `npm run typecheck`, the three tests named in the parent report, and the harness check; quote output. Check the hint in Mirage and Light themes.

## Manager decisions
- Review-loop cap: one fix round only; further differences go to queue-hold.
- A new review `3481a12b21b-UIREVIEW-FIX-UIREVIEW-FIX-add-track-via-right-click` follows this task (Opus, template planning/templates/UIREVIEW-TEMPLATE.md).


## Moved from lane B (2026-11-11T01:59:39)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

