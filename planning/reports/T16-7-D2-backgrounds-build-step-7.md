Task: T16-7-D2-backgrounds-build-step-7 · Result: done

## Changes
Plan task 7 = B7 free-form scenes (plan §1.2, §4, §7 B7). B1–B6 were committed; nothing blocked.
- `src/shared/montage/scenes.ts` (new): `insertScene` (template, `inherit`, panels from a layout, scene effects), `removeScene`, `setSceneLength`, `setScenePanels` (keeps panels by index with their clips; drops texts/overlays on removed panels), `emptyPanel`, `SCENE_GRIDS`, `introIndex`, `insertedLabel`. `retimeScenes`/`newCardId`/`shiftAfter`/`keepCards` moved here from `text.ts`.
- `src/shared/montage/sceneTemplates.ts` (new): intro (3 s, "Title"), outro (3 s, "Thanks for watching"), break (2 s, no text). Intro and outro get a 1 s fade through black as their scene transition. Also `insertTemplate`, and `sceneTitle` (the title-card text, now shared).
- `src/shared/montage/text.ts`: `insertCard`/`removeCard`/`setCardDuration` are now thin wrappers with identical output. `generate.ts` imports `keepCards` from `scenes.ts`.
- `src/shared/montage/model.ts`: `TitleCard.inherit?` marks new scenes that use the montage background.
- `src/shared/montage/background.ts` (`deciding`): a marked scene with no rule of its own takes the montage rule. If the montage has no background it shows `card.color`. Title cards are unmarked, so they keep their colour.
- `src/renderer/src/store/scenes.ts` (new): `addScene`, `addIntro`, `addOutro`, `addSceneNextTo`, `removeScene`, `setSceneLength`, `setSceneColor`, `setScenePanels`. Each is one undo step. The title-card functions in `store/texts.ts` are now wrappers over these.
- `components/InsertedScenes.tsx` (new) + `TextPanel.tsx`:
  - "Insert title card…" became "Add scene…", with kinds Title card / Intro / Outro / Break / Empty scene, plus where, length, colour, text and panels (panels in Advanced only).
  - Quick mode has Add intro and Add outro buttons.
  - New "Inserted scenes" list: colour, length, panels grid, Arrange, Remove.
  - The text "Shows on" list includes the inserted scenes' panels.
- `TimelineView.tsx`: right-click on the Scenes row (Advanced) offers Add scene before/after and "Remove this inserted scene".
- `LayoutEdit.tsx`, `store/sceneLayout.ts`: §22c layout editing is now refused only for scenes without panels (before, all title cards were refused).
- `LayersPanel.tsx`: the overlay "Shows on" list includes the inserted scenes' panels.
- Labels (Intro / Outro / Break / Title card / Inserted scene) updated in `PreviewPanels.tsx`, `EffectsPanel.tsx`, `BackgroundFields.tsx` (plus the inherit hint) and `App.tsx` (scene strip).
- `exportFormats.ts`: panel files show inserted scenes as their plain background.
- `main/render.ts`: the estimate's panel count includes inserted scenes that have panels.
- `helpTopics.ts`: new topic "Intros, outros and scenes" (15 topics); `tours.ts`: Quick tour step "Titles, intro and outro"; `montageSections.tsx`: section info text.
- Tests: `test/scenes.test.ts` (new, 7 tests); `test/help.test.ts` (15 topics, "outro" search).
- Docs: HANDOFF (Completed, Verification log, Exact next step → B8); plan status line and "Changes during build" B7. CHECKLIST not ticked (B7 isn't the last task).

## Commits
- `89a50f9` Phase D: D2 backgrounds part, plan task 7: free-form scenes

## Checks
- `npm run typecheck`: clean.
- `npm test`: 409/409 pass. The first full run had 1 failure: `help.test.ts` expected 14 topics. Updated it to 15 for the new topic.
- `npm run build`: OK.

## Agent findings
None consulted (B11 is the qa-engineer review of B1–B10).

## Deviations / open questions
All are recorded in the plan's "Changes during build" B7:
- **Inherit marker:** `card.inherit: true`. When the montage background is None, an inheriting scene shows its own `card.color` (black for templates), not the base colour. This follows the plan's §4.2 wording "or a dark colour".
- **Panels picker:** "Add panels" is a grid select (none, 1, 2×1, 1×2, 3×1, 2×2, 3×2, 3×3, 4×3, 4×4) plus "Arrange", which opens §22c editing. The Layout section's picker isn't used because it edits montage-wide settings, and `auto-grid` only allows 1/2/3/4/8 panels.
- **Scope of scene functions:** `removeScene`/`setSceneLength` act only on inserted scenes. B9 brings stretching of generated scenes.
- **Intro fade:** an intro at the very start has no scene before it, so its fade-through-black transition doesn't play. It shows only the title's 0.4 s fade-in.

## In-app checks
Test instance, project `%TEMP%\mm-c\t16-2\t16-6.montage.json`, checks in `planning/app/checks/t16-7-*.js`:
- setup (open the project, install helpers): pass, `planning/app/shots/t16-7-setup.png`
- quick (Quick → Titles: Add intro ×2 and Add outro): pass, `planning/app/shots/t16-7-quick.png`
  - The intros are at the start, the outro at the end, each 3 s (+9 s in total), with texts "Title" and "Thanks for watching".
  - The undo step is "Add intro (+3.0 s)" and the tour target exists.
- addscene (Advanced → Add scene…, Empty scene with 2 panels before Scene 1): pass, `planning/app/shots/t16-7-addscene.png`
  - All 5 kinds are offered. The new scene inherits, has 2 empty panels, and is listed as "2 panels (2 × 1)" with an Arrange button.
- fill (drop a Media card on panel 1 of that scene in the preview): pass, `planning/app/shots/t16-7-fill.png`
  - The label says "Add to panel 1: fills its black end (3.0 s)". The panel gets one 3 s clip, the other stays empty, and it's one undo step.
- strip (timeline Scenes-row right-click menu): pass, `planning/app/shots/t16-7-strip.png`
  - Add scene before/after are offered, with no Remove on a generated scene. Add scene after inserts an empty scene, and its own menu removes it again.
  - The first run of this check failed because the check's timeline length was out of date (the check's fault, not the app's). That run left one extra empty scene in the test project.
- inherit (montage background set to the project's video): pass, `planning/app/shots/t16-7-inherit.png`
  - The intro shows the video under its title (preview mean brightness 124.5; its own colour is black). The no-background case was not measured in the app; it's unit-tested.
- arrange (Arrange in the Inserted scenes list): pass, `planning/app/shots/t16-7-arrange.png`
  - It opens §22c layout editing on the 2-panel inserted scene, with two boxes, labelled "this inserted scene".

## Manual checks needed
- Export a montage with an intro/outro, an inserted scene with filled panels, and a montage video background. Check that the export matches the preview, including the outro's fade through black. The export path is unchanged and unit-tested, but no export was run.
- How the Add scene form feels: changing the kind resets length and text to that kind's defaults.
- The Quick tour step "Titles, intro and outro" showing on the Titles row.
- Changing a scene's panel grid when its panels have clips, and Remove/Undo from the Inserted scenes list.
- Opening a project with intros, outros and inserted scenes with panels in stable 1.2. Expected: their colour, with the panels composed over it.
