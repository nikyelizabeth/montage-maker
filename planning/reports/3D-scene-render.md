# 3D-scene-render

Agent: Claude
Result: partial (CPU scene core done; project format, VOR, GPU, texture maps moved to follow-up `planning/queue/2150a10b-3D-scene-render-project-gpu.md`)
Release: 1.8.4b

## What
New pure-TS package `src/shared/scene3d/` (types, limits, math, validate, eval, `cpu/rasterize.ts`, index, README). Scene evaluated at time t via the existing `sampleKeys` keyframe sampling (no second animation store). Parenting, camera (fov or focal length + sensor), thin-lens DOF (gather approximation), lights (ambient/parallel/point/spot, range window), shadow rays with a triangle budget, PBR metallic-roughness (GGX/Smith/Schlick), alpha modes opaque/mask/blend, base-colour texture. Deterministic fixed-order CPU rasteriser with near-plane clipping and a top-left fill rule. Unsupported material features are reported in `notes`, not dropped.

## Not done (follow-up 2150a10b)
- Project fields / `requires: compositing3d` stamp / `KF_ALLOWED` 3D channels / round-trip test (model.ts, migrate.ts, keyframes.ts untouched, so no project can carry a 3D scene yet and nothing can regress).
- VOR rows.
- Normal/occlusion/emissive textures (declared, reported as not rendered).
- WebGL2 GPU path: not started; the manager has not recorded G-GPU additive brief approval (docs/spec/compositing-3d.md), so GPU code was deliberately withheld.
- Parity doc (GPU vs CPU tolerance) follows the GPU path.

## Tests (real output)
`npm run typecheck` -> clean (tsc --noEmit, no output).
`node --import ./test/ts-hooks.mjs --test test/scene3d.test.ts` -> tests 13, pass 13, fail 0. Covers: XYZ matrix math + inverse, parenting + keyframes at t, validation refusals (cycle, NaN, bad index, too many layers, oversize render), CPU determinism (frame sha256 d2da14c8a421a7c8... identical across two renders), empty scene = transparent frame, backface culling/doubleSided, depth order, lights/shadow, PBR/mask/blend, unsupported notes, focal-length override + DOF, near-plane clip, shadow budget refusal.
Not run: full `npm test`, `npm run build`, UI group (no UI/commands/CSS touched; not the last A feature of a stage). MAP regeneration not run (docs/MAP.md untouched); the next task that finishes the package should regenerate it.

## Decisions
- Euler "XYZ" = Rx*Ry*Rz (three.js), +Y up, -Z forward, metres. Documented in README.
- Shadows via brute-force rays under a 200k-triangle budget (refuses with a reason) instead of shadow maps, which keeps the CPU oracle simple and deterministic.
- Entry git status was dirty (planning shots/checks etc.); not staged.

## Journey status
No journey changed; nothing user-visible ships (no UI, no project fields).
