# Task

Status: queued
Model: sonnet
Agents: claude
Id: 3D-import-obj-fbx-deferral
Release: 1.8.4b
Lane: A
Size: medium
Depends: 3D-import-gltf
Owns: src/shared/scene3d/import/obj.ts (new parser, OBJ + MTL), test/scene3dObj*.test.ts, planning/roadmap/DEFERRED-FEATURES.md (FBX row), docs/help/ (supported-formats note)
Must-not-touch: stable checkout/data, gltf parser (reuse its bounds helpers), renderer UI
Tests: typecheck; `test/scene3dObj.test.ts` (v/vt/vn, faces with negative indices, n-gons triangulated, groups, MTL colour/texture maps mapped to PBR approximations, bounds and malformed-input rejection, relative texture paths resolved only inside the project import folder)
Output: commit sha, DEFERRED row
Patent: none known

## Goal
OBJ + MTL import with the same bounds, report and protected-media rules as glTF. FBX: no licence-clean loader exists that we can verify (Autodesk FBX SDK is proprietary; reverse-engineered loaders are a licence/format risk we do not judge here; owner export notes already keep FBX out), so add a DEFERRED-FEATURES row (feature, reason, what unblocks it, owner decision needed) and show an import message that says FBX is not supported and suggests exporting glTF. No FBX code, no SDK.

## Numbered checkpoints
1. OBJ parser. Done when fixtures import and malformed/huge input is rejected within bounds (fuzz test).
2. MTL mapping. Done when MTL Kd/Ks/Ns/map_Kd map to documented PBR approximations with a test.
3. FBX row. Done when DEFERRED-FEATURES.md has the row and the import dialog text for .fbx is covered by a test.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit as "1.8.4b 3D: 3D-import-obj-fbx-deferral ... (Claude)"; update STATE before commit/stop.
