# Report

Task: T16-11-D2-backgrounds-build-step-11 · Result: done

Plan task 11 is B11, the plan's last task: a `qa-engineer` review of B1–B10, then the D2 close of the backgrounds part. QA found no blockers. I fixed the two should-fix items and added tests. The CHECKLIST line is ticked and HANDOFF's "Exact next step" is now §23.

## Changes
- `src/shared/exportFormats.ts`: `panelProject` now drops `effects.background` from the render settings and from every scene. A panel file shows the base colour behind its panel. Before, it re-encoded a media background at panel size, and with show-through on, the whole-frame background showed squeezed into the panel's bars.
- `src/shared/montage/background.ts`: new constant `BG_INTERVAL = 4`, used by the resolver and normalization.
- `src/renderer/src/components/BackgroundFields.tsx`: the card's interval shows and falls back to `BG_INTERVAL`. It showed 5 s while the resolver used 4 s.
- `src/renderer/src/components/TimelineView.tsx`: the band tooltip uses `BG_INTERVAL`.
- `test/bgSound.test.ts`: new test that a panel file drops background rules at the montage and scene scopes, keeps the frame filter, and leaves the input unchanged.
- `test/background.test.ts`: an unset interval gives 4 s items.
- `test/stretch.test.ts`: pins that a roll shrink clamps the next scene's offsets at 0.
- `docs/HANDOFF.md`: Completed and Verification log entries for B11. The interval issue is removed from Unresolved issues and the deferred QA items are added. Next steps now point to §23.
- `docs/CHECKLIST.md`: the backgrounds part is ticked.
- `docs/spec/2026-11-01-d2-backgrounds-plan.md`: B11 notes under "Changes during build".
- `planning/app/checks/t16-11-setup.js`, `t16-11-dontsave.js`, `t16-11-interval.js`: in-app checks (gitignored).

## Commits
- `d7f443f` Phase D: D2 backgrounds part, plan task 11: QA review and fixes

## Checks
- Typecheck is clean, before and after the fixes.
- `npm test`: 426/426 before the fixes, 427/427 after, 0 failures. One new test; the other two additions are assertions in existing tests.
- `npm run build`: OK.

## Agent findings
`qa-engineer` reviewed the code only. Verdict: ready to commit, no release blockers.
- **Fixed:** panel files carried the whole-frame background picture (should-fix).
- **Fixed:** the interval default should be 4 s in the UI, not changed in the resolver, so saved `i<k>` picks keep their boundaries.
- **Checked and fine:**
  - Ripple and roll and their clamps.
  - One undo step per stretch drag.
  - Overlay start trims don't touch `in`, and moves and trims stay inside their clip, scene or montage.
  - The v4 additive format holds.
  - Protected background files go through `checkInputs`, and an export with a locked one is refused.
- **Deferred** (recorded in HANDOFF Unresolved issues):
  - A roll that shortens a scene moves the next scene's offset-0 content earlier. This is now pinned by a test.
  - Texts or overlays past a shrunk scene's end stay in the data.
  - Overlays that are open-ended or fill their scene can't be moved in the band, and a start trim gives an open-ended overlay a fixed length.
  - Tests QA suggested for `layerTrack` are not written.
  - Manual checks QA suggested are not done; they are listed below.

## Deviations / open questions
- Panel files now also leave out a single-colour background rule: the panel shows `render.background` or the card colour, not the rule's colour. This follows QA's suggested fix, since the background is whole-frame. If panel files should keep a colour rule's colour in their bars, that is a small follow-up.
- I didn't regenerate the `t16-6-newer.montage.json` test file. `t16-6-setup.js` can't save over it because the newer-file guard refuses, as designed. I used a new `t16-11-setup.js` to open the project instead.

## In-app checks
- `interval`: **pass**. Whole montage → On → Colour → Set → "Every few seconds", without touching Seconds. The field shows 4 and the header reads "Random: 2 backgrounds, every 4 s". The rule has no `interval`, and the first item ends at frame 120 (4 s at 30 fps). Screenshot: `planning/app/shots/t16-11-interval.png`.
- Setup: `t16-11-setup.js` returned fail because the app first asked "Save changes to t16-6?". I answered Don't save with `t16-11-dontsave.js`, which then passed. Screenshot: `planning/app/shots/t16-11-setup.png`.

## Manual checks needed
- Export panel files from a project with a media background: each panel file should show the base colour behind and around its panel.
- From QA:
  - Lock and unlock mid-session with a protected background video: the preview falls back to the base colour, and an export while locked is refused.
  - Kill the app during a background encode: no plaintext should be left in the temp folder.
  - Timeline drags should stay responsive at 64 panels with an interval background.
  - Open and save a dev project with a media background in packaged 1.2.0, on a copy: it should show the colour fallback.
