# 3D compositing — written design

**Release:** 1.8.4b  
**Companion report:** `planning/reports/3D-contract.md`  
**Also covers (same review):** G-GPU brief for additive WebGL2 3D pass  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Folded:** proposed `4998b-3D-design-adr` (+ scene/cameras/lights/CPU/GPU from 4998c–g)  
**Flag:** `compositing3d` (project `requires` + runtime capability)  
**Review:** approve-with-changes — full text in `planning/reports/3D-contract.md`

## Intent

Add an **optional 3D pass** for layers that opt in. A 3D composition evaluates to **one texture/frame** that the existing flat Canvas2D compositor treats as a normal layer. The flat 2D compositor is **never replaced**. No second animation store, no second export encoder, no OBS/libobs.

## What already ships (reuse)

| Piece | Paths / symbols | Role for 3D |
|---|---|---|
| Preview compositor | `src/renderer/src/preview/compositor.ts` (`PanelPaint`, blend/mask/grade paint) | Flat stack; 3D output is one panel/frame input |
| WebGL2 filters | `src/renderer/src/preview/filtergl.ts` (`FilterGL`, `filterGL()`) | Context/device patterns to **extend**, not fork |
| WebGL2 transitions | `src/renderer/src/preview/transitiongl.ts` | Same device-loss / null-fallback pattern |
| Preview engine | `src/renderer/src/preview/engine.ts` | Frame loop; CSS/crossfade when WebGL2 missing |
| Export | `src/main/render.ts` (`renderBatch`, segment cache) | Offline frames feed existing generated-layer / pre-render paths |
| Shared math / keyframes | `src/shared/montage/txmath.ts`, `kfVisual.ts`, `kfExpr.ts` | 3D channels = ordinary animatable props |
| VOR (descriptive) | `src/shared/vor/{types,registry,plan}.ts` (`OPERATIONS`, `operation`, `BackendId`) | Register 3D ops; Stage A still descriptive until wired |
| ADR G-GPU | `docs/adr/2026-11-06-arch-gpu-rendering.md` | EXPERIMENT; production cutover of 2D ≠ this additive pass |
| Feature stamp | `src/shared/montage/migrate.ts` (`KNOWN_FEATURES`, `deriveRequires`) | Add `compositing3d` when used |
| Generators pattern | `src/shared/montage/generators.ts` | Offline picture without media file — pattern for 3D pre-render feed |

**Evidence (activation HEAD):** product grep for `gltf|GLB|scene3d|compositing3d|expressionInterpreter|nodeGraph|nodecomp` in `src/**/*.ts(x)` → no real 3D/node/expr product (only incidental substring hits such as `WebGLBuffer`).

## Architecture (binding)

```
  Project (optional threeD / camera / light fields)
           │
           ▼
  scene3d eval at time t  (shared, pure) ──► CPU rasteriser (parity + fallback)
           │                                    ▲
           └──► WebGL2 GPU path (preview) ──────┘ capability / flag / device-loss
           │
           ▼
  One RGBA frame ──► existing compositor / export frame feed
```

| Decision | Choice | Reason |
|---|---|---|
| Scene description | **One** schema | Layer↔node↔export share one truth |
| Back ends | WebGL2 **+** pure-TS CPU | CPU = oracle + no-GPU fallback; GPU not required |
| Flat 2D | **Stays** | Additive pass only; G-GPU production cutover deferred |
| Offline feed | **No hidden render worker** first | Reuse generated-layer / FFmpeg feed; worker only if measured need (90-DEFERRED) |
| Project format | Additive optional fields + `requires` | No `PROJECT_VERSION` bump; no destructive migrate |
| Flag | `compositing3d` | Off → no 3D pass; capability fail → CPU |
| Tracking | **Consumer** JSON only | Producer stays 1.8.18 |
| FBX | DEFERRED-FEATURES | Honest refuse; glTF/OBJ only |
| Network | Opt-in only | No auto model packs |
| IPC decoy | Unchanged | Nothing new in `exposed-commands.json` |

## Scene description (schema outline)

Owned by **3D-scene-render** (`src/shared/scene3d/`). Exact TypeScript lands there; this contract binds the axes:

| Concern | Spec |
|---|---|
| Units | Metres for world space; document in README |
| Handedness | Right-handed |
| Up axis | +Y |
| Rotation order | XYZ Euler (degrees in UI; radians in math helpers) |
| Layer transform | position XYZ, rotation XYZ, scale XYZ; parenting by layer id |
| Camera | perspective (focal length / FOV, near/far); optional DOF (focus distance, aperture → CoC model documented) |
| Lights | point, spot, ambient, parallel (directional); intensity/colour; shadows optional with budget |
| Materials | PBR metallic-roughness: base colour, metallic, roughness, normal, emissive, occlusion, alpha modes |
| Meshes | Indices + attributes after import; bounds + triangle/vertex caps |
| Time | Evaluate via existing keyframe channels on these props — **no** second animation system |
| Limits | Max lights, shadow-map size, mesh counts — refuse oversized with reason |

Unknown optional fields **round-trip**. Old projects without fields open unchanged.

## Back ends

### CPU (`src/shared/scene3d/cpu/`)

- Pure TypeScript; no Electron/React.
- Deterministic float order documented; same input → same bytes on the same Node build.
- Used as **parity oracle** and as **fallback** when WebGL2 unavailable, capability query fails, or flag forces CPU.

### GPU (`src/renderer/src/preview/scene3d/`)

- WebGL2 only for this cut (not WebGPU).
- **Own** OffscreenCanvas (do not share FilterGL’s singleton). Same null-on-failure and lost-context recreate pattern.
- **Must-fix:** explicit clear on lock, decoy, and quit — do **not** copy FilterGL’s gap where `forgetProtected()` leaves the singleton until `isContextLost()`.
- Tolerances vs CPU: documented per op (mean abs diff); **not** byte-identical across GPUs (VOR `tolerance` class).
- Export uses the **CPU** result as authority; preview GPU may differ only inside documented VOR tolerance.

### Capability query

At first 3D use: probe WebGL2 + max texture size + extension needs. Fail → CPU path + user-visible notice. Flag off → skip 3D entirely (2D stack only).

## How 3D enters the flat compositor

1. Layers with `threeD` (or equivalent) participate in a **3D group / pass**.
2. Pass renders to an RGBA buffer (GPU texture readback or CPU buffer).
3. That buffer is painted as **one** `PanelPaint` (or equivalent) into `compositor.ts` — same blend/mask/opacity rules as any layer.
4. Layers without 3D remain on the existing 2D path untouched.

## Offline export frame feed (amended after senior-engineer)

| Option | Verdict |
|---|---|
| Feed pre-rendered frames into existing `render.ts` / generated-layer hooks | **Adopt now** |
| New hidden `utilityProcess` / worker for 3D | **Defer** until measured stall; separate brief |
| Second FFmpeg encoder pipeline | **Forbidden** |

**Must-fix (blocker):** export frames follow `prepareGeneratorVideo` pattern — `mkdtemp` under that job’s `workParent`, `dispose` on success / failure / cancel / lock; **never** `stagingTemp`; **never** a shared cache. Models/textures use the existing sealed asset path. In-memory GPU/CPU buffers clear on lock. No new cipher. FFmpeg may read job-private PNGs the same way generators already do; that is not a shared-cache plaintext leak.

Jobs: cancel / lock mid-render leaves project unchanged.

## VOR

Register descriptive ops (e.g. `scene3d.rasterise`, camera/light params) in `src/shared/vor/` with `ImplRef` to CPU + preview-webgl symbols. Stage A remains descriptive until executors read it; `test/vor.test.ts` must stay green (every new op has fixture / tolerance note).

## Protected media / security

- Models, textures, shadow maps, scene temps, rendered frames: profile-scoped encrypted storage like any asset; **never** plaintext disk or shared cache.
- Lock / decoy: clear GPU + CPU caches; decoy cannot open new 3D IPC channels.
- No new entries in `docs/automation/exposed-commands.json`.
- Imported files untrusted: size/depth/count/time bounds; fuzz parsers (assets task).

## Feature flag + migrate (amended after senior-engineer)

- Stamp `compositing3d` from `deriveRequires` / `stampArrangement` (including sequences) whenever any 3D field or 3D keyframe channel is present.
- **Must-fix:** add 3D channels to `KF_ALLOWED` **before** any project with them is saved (`normalizeKeyframes` currently drops unknown channels).
- Explicit copy of camera / light / `threeD` fields in `normalizeProject` — **not** generic unknown passthrough.
- Open → normalize → save test: old projects unchanged; 3D project round-trips and stamps `requires`.
- No `PROJECT_VERSION` bump.

## Out of scope this cut

See `planning/replan/proposed-tasks/1.8.4b-next/90-DEFERRED.md`: FBX, USD/Alembic depth, advanced glTF extensions, tracker producer, AE expression dialect, production GPU replacement of Canvas2D, cloud model packs, hidden render worker.

## G-GPU brief (manager approval — not owner)

**Question:** Does the additive WebGL2 3D pass require full G-GPU **production** gate (owner) before code?

**Recommendation:** **No owner G-GPU production cutover.** This cut is an **EXPERIMENT / additive** path behind `compositing3d` with CPU fallback; the ADR’s production migration (replacing the existing compositor) stays deferred. **Manager** records approval of this brief **before** `3D-scene-render` lands GPU code under `src/renderer/src/preview/scene3d/`.

**Safeguards already binding:** dual back end, flag, device-loss → CPU, protected cache clear, no 2D replacement, no new process by default.

**Manager action:** approve this brief in the activation report / HANDOFF note so `3D-scene-render` may implement GPU after CPU model lands.

## Senior-engineer (accepted into this spec)

- **Verdict:** approve-with-changes (Grok senior-engineer, 2026-11-22).
- Export temps = generator `workParent` pattern; no shared cache; no worker now.
- Explicit migrate + `KF_ALLOWED` + `requires` stamp.
- Own WebGL context + lock/decoy/quit clear.
- Manager additive G-GPU brief ≠ owner production gate.
- Full ranked list: `planning/reports/3D-contract.md`.
