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
Shadow-map GPU path, WebGL2 path (3D-scene-render-b checkpoint 4, gated on the manager's G-GPU additive approval), motion blur, glTF/OBJ import (3D-assets-export), UI (3D-UI).

## Texture maps (CPU)
`normalTexture` (+ `normalScale`): tangent-space, linear, +Y up in the image; tangent = dP/du and bitangent = -dP/dv per triangle from the UVs, orthogonalised to the surface normal; degenerate UVs keep the surface normal; shadow rays still start on the geometric normal. `occlusionTexture`: red channel, linear, multiplies the ambient term together with `occlusion`. `emissiveTexture`: sRGB, multiplied with `emissive`. Samplers are nearest, repeat-wrapped.

## Project integration (`project.ts`)
`Layer.threeD?: Scene3D` on an overlay layer (textures are not stored in the project) and the layer keyframe channels `posZ`, `rotX`, `rotY`, `camFov` (`THREE_D_KF`, layers only). Either one stamps `requires: compositing3d` (main arrangement and sequences). Additive: no `PROJECT_VERSION` bump; projects without them are byte-unchanged. VOR: `scene3d.rasterise` / `scene3d.eval` in `src/shared/vor/scene3dOps.ts` (declared, not merged into `OPERATIONS` until GPU parity fixtures exist, like grade ops).

## Security
Buffers are in-process only; nothing is written to disk or a shared cache here. Callers clear references on lock.
