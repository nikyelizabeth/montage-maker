# 3D-UI — 3D viewport + inspector

Agent: claude
Result: done
Release: 1.8.4b

## What
A layer that carries a 3D scene (`Layer.threeD`) now shows, in its Layers inspector, a **3D viewport** and **Camera / Lights / Material / Model** sections. The viewport draws the CPU reference frame (the same pass the export uses): drag to orbit, wheel or +/- to dolly, arrow keys to orbit (Shift = bigger step), Closer/Farther buttons. All edits go through the existing `setLayer`, so each gesture is one undo step (drags/sliders coalesce).

Touched modules (all additive):
- `src/renderer/src/components/scene3d/` new: `sceneEdit.ts` (pure orbit/dolly/camera/light/material edits, never mutate), `Scene3DViewport.tsx`, `Scene3DInspector.tsx` (`Scene3DPanel`).
- `LayersPanel.tsx`: one line mounts `Scene3DPanel` when `l.threeD`.
- `store/layers.ts`: `addModelFromPicker()` (same import path as overlays).
- `src/main/index.ts`: picker gets a "3D models" filter (.glb/.gltf/.obj; textures/.bin/.mtl are selected with them).
- `commands.ts` / `menuModel.ts` / `App.tsx` / `store/menuItems.ts`: one command `media.addThreeDModel` ("Add 3D model…", Media menu + Ctrl K). Not in `exposed-commands.json`; snapshot, command map doc, UI inventory and `commands.test.ts` menu list updated.
- `styles.css`: `.scene3d-*` rules, tokens only.

## Acceptance
- Viewport shows 3D layers; tools undoable (harness: arrow orbit, wheel dolly, undo back to the starting camera). Menu row intact; no second page selector.
- Inspector: camera (FOV, depth of field, near clip, reset), lights (type, intensity, colour, position, shadows, add/remove, 16-light limit refused with a message), material (colour, metallic, roughness, transparency, both sides, "Not drawn:" notes from the importer), model summary + honest note: FBX and Draco/meshopt models are refused with a message.
- States: empty (no mesh) notice, scene-invalid error notice, heavy-model low-res notice, locked layer (tools disabled, picture still shows). Help text only in titles/notices, no paragraphs.
- Protected: no new IPC/channel; the viewport only renders in memory from the already-open project; protected model import still goes through `stageOverlayModel` (sealed). Decoy: no new channel.
- Known limit: the main preview does not yet paint 3D layers (the preview/export feed wiring is queued separately as 2150a12c); this task's viewport is the in-inspector frame.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/scene3dEdit.test.ts`: 6 pass 0 fail (orbit keeps the camera aimed at the target over 48 yaw/pitch combos, clamps, dolly limits, no mutation, light limit, colour round trip).
- `npm run typecheck`: clean.
- qa/shortcut/automation/uiSecurity + scene3dEdit: 119 pass 0 fail (before the final rename; after: commands/menuItems/shortcutSnapshot 34 pass 0 fail).
- Full `npm test` (CSS touched): first run 7240 tests, 1 fail (`commands.test.ts` H7 pinned the Media menu list; updated). After the fix the affected files pass; full suite not re-run end to end after that one-line list change.
- `npm run design:check`: OK. `npm run docs:map` regenerated, MAP current.
- Harness `planning/app/checks/3d-ui.mjs` (1366x768): 4/4 PASS (viewport painted 3647 px; arrow orbit changes position and keeps distance 4.0003; wheel dolly 4.0003 -> 3.637; undo restores [0,0,4]).

## Theme evidence
Shots (viewport, camera section visible, focus ring on the stage) in all 7 themes: `planning/app/shots/3d-ui-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png`. I read Mirage and Light by eye (cube visible, controls readable, focus ring visible); the other five were shot but not individually inspected. Framing in the shots enlarges the Properties pane (harness-only styling).
Not covered: 125/150/200% scales (follow-up for UIREVIEW), a real pointer-drag (the harness sends keys + wheel; pointer capture needs a real pointer), the Lights/Material sections were not shot.

## Follow-ups
- `queue-hold/2150b20-UIREVIEW-3D-UI-waiting.md` (already present): manager places it.
- Preview painting of 3D layers = 2150a12c.
- Manager: `docs/HEALTH.md` and many planning files were dirty on entry and are not part of this commit.
