# Task

Status: queued
Model: opus
Agents: claude
Id: 3D-assets-export-d
Release: 1.8.4b
Lane: A
Size: small
Overlap-ok: yes
Depends: 3D-assets-export-c
Owns: src/main/scene3dImport.ts; the existing media-import call site (find it with Grep, name it in the report); test/scene3d-export-main.test.ts; docs/MAP.md; planning/reports/3D-assets-export-d.md
Must-not-touch: viewport/inspector UI (3D-UI); docs/automation/exposed-commands.json; FBX; network downloaders; OBS/libobs; stable checkout/data; runner scripts
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/scene3d-export*.test.ts; qaUi/shortcut/automation/uiSecurity set if any command or UI is added

# Goal
Checkpoint 2 left over from 3D-assets-export-c: call `stageModelImport` (src/main/scene3dImport.ts) from the existing media-import flow for .glb/.gltf/.obj; store the result as project media + `overlay.threeD` (layer `threeD` field); show `notes` to the user. Any new command is registered held, not exposed.

# Checkpoints
1. Find the import flow, add the call site (user-selected siblings only). Done when a test imports a model into a protected-project fixture without a plain file written and the layer carries `threeD`.
2. Notes surfaced; typecheck, docs:map, commit; if UI/commands changed run the qaUi/shortcut/automation/uiSecurity tests.

# Manager decisions
- Export feed landed in 3D-assets-export-c (stdin pipe; one 3D layer per export; sealed destinations refuse 3D layers).
- Safest option: if the import flow cannot hold `threeD` without a UI change, add only the main-side function and report it.
