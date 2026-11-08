# UX-combined-lane-names-shot
Agent: Claude
Result: done

## What
- TimelineView hover: in Combined (`linkAxis`) the bottom group headers (Music / Overlays / Text) now have a tooltip; the Text one says "Text group (shown as Titles / Captions in Combined)", so the real group name stays reachable. Panel lane tooltips already used the real panel label ("Panel 1. ...").
- New harness check `planning/app/checks/ux-combined-lane-names.mjs`.

## Evidence (real output, harness via planning/hw.ps1)
- typecheck ok; `test/timelineView.test.ts` 11/11 pass; build ok.
- PASS label column reads 200 in Combined {"header":200,"corner":200}
- PASS group tooltip names the real Text group (titles incl. "Panel 1. Double-click to rename ..." and "Text group (shown as Titles / Captions in Combined)...")
- PASS M/S/R on one row at compact (S), normal (M), large (L) for Kick/Snare/Bass/Guitar/Vox (the Drum Bus header has no M/S/R by design).
- Shots: planning/reports/fidelity/combined.png (recomposed, M), combined-lanes-compact.png, combined-lanes-normal.png, combined-lanes-large.png.

## Notes
- Large and normal gave identical header positions in this 1440x900 window (track rows already capped by available height); not changed.
- In the shot the video part of Combined is very short (Main lane clipped); that is a separate layout matter, not part of this task.

## Not done
- Gate/SIGNOFF line left to the manager (no sign-off file edited).
