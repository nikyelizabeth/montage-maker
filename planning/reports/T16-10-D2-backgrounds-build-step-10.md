Task: T16-10-D2-backgrounds-build-step-10 · Result: done

Changes:
- `src/shared/montage/layerTrack.ts` (new, pure): `layerRows` (one row per overlay layer, top first; shown frames, limit = clip place / scene / montage, clip length for disappearing videos), `moveLayer` (keeps the length, clamps inside the limit), `trimLayer` (start or end edge, ≥ 1 frame, inside the limit, not past a disappearing clip's end). Drags patch only `start`/`duration`.
- `src/renderer/src/components/TimelineView.tsx`: Overlays band between Music and the text band (TEXT_H rows, up to 3 shown, wheel scroll), drawing (bars, names, ▶ clip / P<n> panel marks, hidden dimmed, selected outlined with its allowed range shaded), hit-testing, hover tips/cursors, click selects (`selectLayer`), drag move/trim with snapping (Alt bypasses), one undo step per drag (`setLayer`, coalesce `layer-drag:<id>`, "Move overlay"/"Trim overlay"). Quick mode and locked layers only select.
- `test/layerTrack.test.ts` (new): 5 tests.
- `docs/HANDOFF.md`: Completed B10, Verification log B10, Exact next step → B11 (qa-engineer review of B1–B10).
- `docs/spec/2026-11-01-d2-backgrounds-plan.md`: "Changes during build" B10.

Commits: 6748681 Phase D: D2 backgrounds part, plan task 10: overlays band

Checks:
- `npm run typecheck`: clean.
- `npm test`: 426/426 pass (5 new).
- `npm run build`: OK.

Deviations / open questions:
- Rows come from a new `layerTrack.ts` (as `trackRows` does for texts), not from `textTrack.ts` itself. The band is separate, between Music and Texts, not mixed into the text band.
- "Limited to" means the whole bar stays inside its range. A move keeps the shown length and clamps, so a bar that fills its clip/scene/montage can't be moved, only trimmed. Panel overlays are limited to their scene.
- A start trim doesn't change the layer's `in` point, because `in` is a look key shared by linked copies. The picture then starts from its in point at the new start.
- No context menu in the band (not in B10's scope).
- CHECKLIST not ticked: B11 (the qa-engineer review) is the plan's last task.

In-app checks (test instance, project t16-6 with 2 scenes; checks in `planning/app/checks/t16-10-*.js`):
- setup: two shapes added, the second set to Scene 2, panel 1. The band shows two rows and the panel bar is cut to scene 2. PASS (`planning/app/shots/t16-10-setup.png`).
- drag, whole-frame layer: edge cursor and tip; a bar that fills the montage only selects; trim end 5 → 2 s (undo label "Trim overlay"); move to 1–3 s ("Move overlay"); pushing past the end clamps at 3–5 s; Undo restores 1–3 s.
  drag, panel layer: trim to 1 s; pushing right clamps at the scene end; dragging the start before the scene clamps at the scene start.
  PASS (`planning/app/shots/t16-10-drag.png`). On the first run the check expected a "grab" cursor on a bar that fills its range. The app correctly showed "pointer", so the check was fixed and rerun from setup.
- clip: the layer put on a selected clip (0–2 s); trimming past the clip clamps at 2 s; shortened to 1 s; pushing right clamps at 1–2 s; the tip says "On a clip…". When locked, a drag changes nothing and the tip shows the lock. PASS (`planning/app/shots/t16-10-clip.png`).

Manual checks needed:
- How dragging overlay bars feels with a real mouse, and the snap distance.
- The overlays band together with a text band at small timeline heights (how rows are shared), and more than 3 overlays (wheel scrolling).
- Quick mode: clicking a bar only selects.
- A video/GIF overlay set to "disappear" at its end, trimmed in the band (unit-tested only).
