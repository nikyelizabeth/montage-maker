Task: T16-9-D2-backgrounds-build-step-9 · Result: done

## Changes
- `src/shared/montage/stretch.ts` (new, pure): `stretchScene` (ripple / roll, end-anchor rule for scene-bound texts and overlays, cut at a shorter end, `Scene.fixed`, locked `card.owner` scenes refuse, at least one frame, roll keeps one frame of the next scene, roll at the last scene = ripple), lane growth by fill policy, `continueLane`, `planStretch` (cached continuations per drag), `STRETCH_FILLS`, `stretchLocked`.
- `src/shared/timeline.ts`: `laneLists` extracted from `buildTimeline` (panel assignment + shuffle, same rng order; no behaviour change).
- `src/shared/montage/model.ts`: `Arrangement.stretchFill?: StretchFill` (additive, v4).
- `src/shared/montage/generate.ts`: `stretchFill` kept on regenerate.
- `src/renderer/src/store/scenes.ts`: `startStretch`, `stretchDrag` (coalesce `stretch:<id>`, re-applies to the drag-start arrangement; "Stretch scene" / "Roll scenes"), `setStretchFill`, `stretchFillOf`.
- `src/renderer/src/components/TimelineView.tsx`: scene end-edge drag in the Scenes row (cursor and tip, snapping, zoom held during the drag), Alt flips ripple/roll, clicking the "Scenes" label toggles roll ("Scenes ⇄"), Scenes-row menu: roll toggle and "When a scene gets longer" choices.
- `test/stretch.test.ts` (new, 7 tests).
- `docs/HANDOFF.md` (Completed, Verification log, Exact next step → B10), plan file (status B1–B9, "Changes during build" B9).

## Commits
- `8148eea` Phase D: D2 backgrounds part, plan task 9: scene stretching

## Checks
- `npm run typecheck`: clean.
- `npm test`: 421/421 pass (7 new).
- `npm run build`: OK.

## Deviations / open questions
- Alt flips ripple/roll (plan §5.3), so for scene edges Alt does not bypass snapping (§5.3 also says "Alt bypasses"); the Snap toggle does that.
- Edges are dragged in the Scenes row, which only shows with 2+ scenes, so a single-scene montage has no edge to drag.
- `continueLane` for automatic layouts uses the library in order (the generator's Feed list), with panels taking turns on the new items; fixed layouts use the extracted `laneLists`. It uses the project seed and ignores batch shuffles.
- When roll moves the next scene's start earlier, its panel offsets are clamped at 0. Its lanes then fall short at the end and get the fill policy.
- "Add more media" falls back to `render.unevenMode` ('stretch' acts as hold) for inserted scenes or panels with no sources. Empty panels stay empty.
- The roll toggle is not saved. The fill setting is saved (`Arrangement.stretchFill`).
- Help topic "Stretching in the timeline" (§6) is not part of §7 B9 and was not added. Left for B11 or a help pass.
- All of this is recorded in the plan's "Changes during build".

## In-app checks
These ran on the isolated test instance with the B6 project t16-6 (2 scenes).
- Setup (open the project, Advanced mode): pass (2 scenes). The pass flag printed false only because the first version of the script expected more than 2 scenes; the script now expects more than 1. `planning/app/shots/t16-9-setup.png`
- Ripple drag of scene 1's end from 3 s to 4 s: pass. Edge cursor and tip shown, scene 2 moves to 4 s, each panel gets a new item the scene didn't show, one "Stretch scene" undo step restores exactly. `planning/app/shots/t16-9-ripple.png`
  - The first run of this check found a bug: at fitted zoom the timeline refit while the scene grew, so the edge ran away from the pointer. The zoom now holds during the drag, and the check was rerun after the fix.
- Roll: pass, both ways. Label toggle and drag from 4 s to 3 s: total stays 6 s, scene 2 grows to 3 s, "Roll scenes" undo step. Alt in ripple mode, 4 s to 4.5 s: scene 2 is 1.5 s with offsets 0.5. `planning/app/shots/t16-9-roll.png`
- Scenes-row menu "When a scene gets longer" → Hold: pass. The setting is saved, a drag then holds the last pictures (no new clips, hold 1 s), and the tick moves to Hold. `planning/app/shots/t16-9-menu.png`

## Manual checks needed
- How the drag feels with a real mouse: snapping, Alt flipping mid-drag, and long drags with auto-scroll at fitted zoom and when zoomed in.
- Preview playback and an export of a stretched scene, a rolled scene (next scene's offsets) and the Repeat fill. Export and preview use the arrangement as before, but this wasn't run here.
- Ripple with texts, overlays and music on a real project: scene-bound titles stay put, montage titles after the edge move, music doesn't move.
