## STATE (updated 2026-11-22 by Claude)
Last commit: CP3 commit (after ea892e087 CP2, 3bff8ce14 CP1); full npm test 7157/0 fail, build OK, MAP regenerated
Done: CP1 (Layer.threeD + KF 3D channels posZ/rotX/rotY/camFov + compositing3d stamp; test/scene3dProject.test.ts 5/5); CP2 (src/shared/vor/scene3dOps.ts, declared not merged into OPERATIONS like grade ops; vor.test.ts 18/18)
Next action: CP4 WebGL2 GPU path ONLY once the manager records the G-GPU additive brief approval (not recorded yet); CP3 done (normal/occlusion/emissive on CPU).
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Id: 3D-scene-render-b
Release: 1.8.4b
Lane: A
Model: opus
Agents: claude
Size: large
Overlap-ok: yes
Depends: 3D-scene-render
Owns: src/renderer/src/preview/scene3d/ (WebGL2 GPU path, own OffscreenCanvas); src/shared/montage/model.ts + migrate.ts + keyframes.ts (optional threeD/camera/light fields, KNOWN_FEATURES, deriveRequires, 3D channels in KF_ALLOWED); src/shared/vor/ (3D op rows only); src/shared/scene3d/ (normal/occlusion textures, README); test/scene3d*.test.ts; test/migrate*.test.ts if touched; docs/MAP.md if regenerated; planning/reports/3D-scene-render-b.md
Must-not-touch: 3D viewport/inspector UI; importers; nodecomp/; expressions/; docs/help; docs/automation/exposed-commands.json; stable checkout/data; replacing the Canvas2D compositor; PROJECT_VERSION bump
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/scene3d*.test.ts test/vor.test.ts + migrate/keyframe tests; full npm test + build before the last commit

# Goal
Finish what 3D-scene-render left: project integration, VOR rows, GPU path, texture maps.

# Checkpoints
1. Project format (additive): optional `threeD` / camera / light fields copied explicitly in `normalizeProject`; add 3D channels to `KF_ALLOWED` BEFORE any save; stamp `compositing3d` in `deriveRequires` (incl. sequences); unknown fields round-trip. Done when an open -> normalize -> save test shows old projects byte-unchanged and a 3D project round-trips with `requires`.
2. VOR: register `scene3d.rasterise` etc. with tolerance notes. Done when `test/vor.test.ts` is green.
3. CPU: normal-map (tangent from UV), occlusion and emissive textures. Done when fixture tests pass and the `normalTexture is not rendered` note disappears.
4. GPU (only after the manager records the G-GPU additive brief approval; see docs/spec/compositing-3d.md): WebGL2 path with its own OffscreenCanvas, capability probe -> CPU fallback, explicit clear on lock/decoy/quit, GPU-vs-CPU mean-abs-diff tolerance documented. Done when the parity test passes under the harness (planning/hw.ps1) and flag off = no 3D pass.

# Manager decisions
- CPU stays the export authority; GPU differences stay inside documented tolerance.
- No hidden render worker; export frames follow the generator `workParent` pattern (3D-assets-export).
