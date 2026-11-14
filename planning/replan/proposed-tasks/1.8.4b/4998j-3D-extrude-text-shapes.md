# Task

Status: queued
Model: sonnet
Agents: claude
Id: 3D-extrude-text-shapes
Release: 1.8.4b
Lane: A
Size: medium
Depends: 3D-lights-shadows-pbr; 1.6.19 text-on-path/shape layers released
Owns: src/shared/scene3d/extrude.ts (new: polygon triangulation, extrusion, bevel), test/scene3dExtrude*.test.ts
Must-not-touch: stable checkout/data, the 1.6.19 text layout and shape-layer modules (consume their outline output only)
Tests: typecheck; `test/scene3dExtrude.test.ts` (triangulation of concave polygons and holes, extrusion depth, bevel profile, normals, vertex-count bounds, determinism)
Output: commit sha
Patent: none known

## Goal
3D text and shape extrusion: take glyph outlines from the shared text layout (1.6.19) and vector paths from shape layers, triangulate (own ear-clipping/monotone code, or a permissive library recorded in DEPENDENCIES), extrude with depth and optional bevel, generate normals and UVs, front/side materials; results are scene meshes usable by both renderers. Complexity and vertex counts bounded; font outlines come from the licensed-font path already in the app (no new font sources).

## Numbered checkpoints
1. Geometry. Done when concave/holed polygons triangulate with expected counts and area preserved (tests).
2. Extrude + bevel. Done when watertight meshes (every edge shared by two faces, test) are produced for fixtures.
3. Hook-up. Done when a text layer and a shape layer set to 3D render in the CPU renderer fixture with the expected silhouette.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit as "1.8.4b 3D: 3D-extrude-text-shapes ... (Claude)"; update STATE before commit/stop.
