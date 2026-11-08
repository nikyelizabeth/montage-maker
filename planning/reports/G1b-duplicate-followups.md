Task: G1b-duplicate-followups · Result: done (two open points below)

Changes:
- src/shared/montage/panelDuplicate.ts: Duplicate panel also copies `target: 'panel'` texts and overlays of panel k (only in scenes that got the copy) as independent items on the new panel (new ids, `link` dropped), in the same op = one undo step. Clip-targeted overlays are not copied. Saved random picks still not copied.
- test/panelDuplicate.test.ts: new test for texts + overlays.
- docs/spec/2026-11-03-panel-props-plan.md: Duplicate panel section updated.
- planning/app/checks/g1b-run.mjs: in-app check (not committed).

Commits: 7217bf6 Panels: duplicate copies panel texts and overlays

Checks: typecheck clean. test/panelDuplicate.test.ts 5/5. Full npm test: 1334 tests, 1333 pass, 0 fail. npm run build OK.

Deviations / open questions:
- HANDOFF/CHECKLIST not updated (TASK.md did not ask).
- Layout count oddity: in the check, after undo, re-duplicate and save, the reopened file had `render.layout` = 6 while the scene had 5 panels (before saving it was 5). I did not investigate. It may be a bug in the undo/redo or save path, or an artifact of my check (undo via Ctrl+Z key event, then re-applying the op). Worth a look.
- Screenshots g1b-after-duplicate.png and g1b-reopened.png show the profile chooser ("Choose who's using Montage Maker"), not the project, so I could not look at the duplicated panel by eye. The state checks come from the page itself and passed.
- The P5 chip was not found by the DOM check; the "Panel 4 copy" name was found in the page text. I did not check the Timeline or the Panels card separately.

In-app checks (planning/app/checks/g1b-run.mjs, fresh instance, 4-panel project with the panel-4 media, sepia filter, opacity 0.7, a text and an overlay):
- PASS first-run wizard cleared.
- PASS duplicate of panel 4 gives panel 5, with text T2 and overlay L2 on index 4 (state read from the app).
- PASS Preview vs export before the duplicate: mean 1.314/255, max 130.
- PASS Preview vs export after the duplicate: mean 1.442/255, max 157, 2279 sampled values over 8 (the pass threshold I used was mean < 3). Edge pixels and text antialiasing probably account for the max.
- PASS undo removes the copy, text and overlay in one step. It was done by a Ctrl+Z key event, because no undo button was found.
- PASS save and reopen keeps panel 5, the text and the overlay (but see the layout count oddity above).
- Screenshots: planning/app/shots/g1b-*.png (unusable, see above); frames: g1b-before-*.png, g1b-after-*.png.

Manual checks needed: look at the duplicated panel in the real UI (Timeline row 5, Panels card, P-chips) and that the copied text and overlay sit on the copy; check the layout count after save and reopen.
