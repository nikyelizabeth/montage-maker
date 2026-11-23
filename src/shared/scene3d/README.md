# scene3d — 3D scene core (flag `compositing3d`)

Pure TypeScript: no Electron, React or DOM. One scene description, two back ends (CPU reference here; WebGL2 in
`src/renderer/src/preview/scene3d/`, not yet landed). The flat 2D compositor is never replaced: a 3D pass produces one
RGBA frame that is painted as an ordinary layer.

## Public interface (`index.ts`)
- `evalScene(scene, t)` — samples keyframe tracks (existing `sampleKeys`, same `{t,v,e}` keys), resolves parenting, builds the view. Throws `Scene3DError` with readable reasons.
- `validateScene`, `validateRenderOptions` — refuse (never truncate) NaN/Infinity, parent cycles, duplicate ids, bad indices, oversize (`SCENE3D_LIMITS`).
- `renderCpu(evaluated, {width,height,background?})` — RGBA8 straight alpha, sRGB; `notes` lists unsupported material features.

## Conventions
Metres; right-handed; +Y up; camera looks down -Z; column-major 4x4; rotation degrees, Euler "XYZ" = `Rx*Ry*Rz` (Rz first).
Track paths: `<layerId>.position|rotation|scale.x|y|z`, `<layerId>.opacity` (>0 = visible), `camera.position|rotation.*`, `camera.fovDeg`, `camera.focalLengthMm`, `camera.focusDistance`, `camera.fStop`, `light:<id>.intensity|position.*|rotation.*`.

## CPU determinism
Plain IEEE doubles; fixed order: layers in scene order, triangles in index order, pixels row-major, lights in scene order; blend triangles sorted far-to-near with scene order as tie-break. No random, no clock. Same input gives the same bytes on the same Node build; across CPUs only `Math.pow/sin/cos/tan` last-bit differences are possible. Export treats the CPU frame as authority.

## Rendering model
Near-plane clipping, top-left fill rule, perspective-correct attributes, depth buffer, GGX/Smith/Schlick metallic-roughness, ambient/parallel/point/spot lights (point/spot inverse-square with optional range window; parallel intensity pi = diffuse white), shadow rays (budget `maxShadowTriangles`), alpha modes opaque/mask/blend, thin-lens DOF as a gather blur (approximation: no scatter).

## Not implemented yet (declared, never silent)
Normal/occlusion/emissive textures (the CPU reports `normalTexture is not rendered`), shadow-map GPU path, WebGL2 path, motion blur, glTF/OBJ import (3D-assets-export), UI (3D-UI), project fields + `requires` stamp + `KF_ALLOWED` channels (see report), VOR rows.

## Security
Buffers are in-process only; nothing is written to disk or a shared cache here. Callers clear references on lock.
