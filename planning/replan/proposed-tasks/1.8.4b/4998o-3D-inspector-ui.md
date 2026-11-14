# Task

Status: queued
Model: sonnet
Agents: claude
Id: 3D-inspector-ui
Release: 1.8.4b
Lane: A
Size: medium
Depends: 3D-viewport-ui
Owns: src/renderer/src/components/Inspector3D*.tsx (new), model import dialog component (new), src/shared/commands.ts (registrations), test/ui/ baselines for the touched rows only, docs/help/
Must-not-touch: stable checkout/data, viewport navigation code, parser/renderer internals
Tests: typecheck; command snapshot tests; `npm run ui:inventory`; targeted qa:ui pages; one in-app check (import a glTF, set camera lens/DOF, add a spot light with shadow, change a material, undo)
Output: commit sha, screenshots in planning/app/shots/
Patent: none known

## Platform fit
- Reuses: shared inspector section, number/slider/colour/select components and tokens, existing media import dialog and report list, keyframe stopwatch/graph editor controls from 1.6.19.
- Registers: commands model.import, camera.add/settings, light.add/settings, material.edit, scene.importReport; menu entries; Ctrl K.
- Specialised: inspector sections only for 3D layers/cameras/lights/models; hidden when the layer is flat.
- Tests: unit (commands), qa:ui rows, all 7 themes, scales 100/150/200.
- New shared pattern?: no.
- Workflow: drop a model, light it, aim the camera, tweak the material, render.
- Priority tier: Primary = transform + camera lens/focus; Secondary = light and material basics; Advanced = shadows, DOF detail, motion blur; Rare = shader/limit settings, import report.
- Map: UX organisation map rows + ui:inventory updated.

## Goal
Inspector sections and dialogs for 3D: transform XYZ with keyframe controls, camera (lens/focal length/DOF/clip), lights (type/colour/intensity/cone/shadow), material (PBR basics with texture slots), model import dialog with the import report (ignored extensions listed), 3D text/shape extrusion depth/bevel, "accepts lights / casts shadows" toggles. Help text behind "?" popovers only.

## Numbered checkpoints
1. Sections. Done when each section edits the scene model through commands with undo and keyframing (test).
2. Import dialog. Done when glTF/OBJ import shows the report and refuses FBX with the documented message (test).
3. Self-review. Done when fidelity table (no mockup: say so) + 7-theme screenshots are in the report; Size medium -> UIREVIEW 4998p queued.

## Binding acceptance and execution
See 00-overview.md binding block; also Taskbar-safe UI, UI/UX excellence rules.
Commit rule: commit as "1.8.4b 3D: 3D-inspector-ui ... (Claude)"; update STATE before commit/stop.
