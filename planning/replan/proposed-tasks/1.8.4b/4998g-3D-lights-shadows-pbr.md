# Task

Status: queued
Model: opus
Agents: claude-opus
Id: 3D-lights-shadows-pbr
Release: 1.8.4b
Lane: A
Size: large
Depends: 3D-cameras-dof
Owns: src/shared/scene3d/light.ts and material.ts (new), src/shared/scene3d/raster/shade.ts (new), src/renderer/src/preview/scene3dgl.ts (lighting/shadow passes), test/scene3dLight*.test.ts
Must-not-touch: stable checkout/data, flat compositing
Tests: typecheck; `test/scene3dLight.test.ts` (Lambert/GGX analytic values, attenuation, spot cone, parallel light, shadow-map bias and PCF on a known occluder, ambient); CPU vs GPU parity on a lit fixture
Output: commit sha
Patent: none known

## Goal
Lights: point, spot (cone/feather), ambient, parallel; colour, intensity (stated units), falloff; shadows (shadow maps with bias and soft edges; point-light cube maps only if cheap, else spot/parallel first and a documented limit); layer options "accepts lights", "casts shadows", "accepts shadows"; PBR metallic-roughness shading (base colour, metallic, roughness, normal map, emissive, occlusion, alpha modes) identical in CPU and GPU within tolerance. Linear-light shading in the project working space per colour policy. Shadow maps/depth targets are protected frames (memory only, cleared on lock).

## Numbered checkpoints
1. Shading maths. Done when BRDF/attenuation tests pass with analytic values.
2. Lights + shadows. Done when an occluder casts the expected shadow footprint for spot and parallel lights and the limit for point lights is documented.
3. Materials. Done when the glTF sample-style fixtures (sphere grid of metallic/roughness values, generated in the test) match CPU/GPU within tolerance.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit as "1.8.4b 3D: 3D-lights-shadows-pbr ... (Claude)"; update STATE before commit/stop.
