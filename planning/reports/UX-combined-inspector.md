# UX-combined-inspector
Agent: Claude
Result: done

## What
Combined inspector card (CombinedInspectorCard): clip name, V<n> sub-line, compact rows Speed / Transition in / Crop / Colour / Linked audio; project summary card when nothing is selected. Commit 3a90957c.

## Evidence
- typecheck ok, npm test 2868 / 0 fail, build ok (from the commit message).
- Harness: ux-combined-fidelity-shot.mjs, 4 PASS (fixture content, combined layout, take panel hidden, one ruler) plus shot.
- Side-by-side: planning/reports/fidelity/combined.png (2752x900, app left, CombinedV5 right).

## Not done (MISSING, no backing feature, hidden)
- SNAP CUTS TO MUSIC Off/Beat/Bar/Section: the video timeline has no snap-to-music setting.
- EFFECTS list rows in the inspector.
The fixture shot has nothing selected, so the shot shows the project summary state only.
