# 3D-scene-render-b
Agent: Claude
Result: partial (CP1-CP3 done; CP4 GPU not started: gated)

## What / why
- CP1 project format (additive, no PROJECT_VERSION bump): `Layer.threeD?: Scene3D` (model.ts); layer keyframe channels `posZ`, `rotX`, `rotY`, `camFov` added to `KF_PROPS` + `KF_ALLOWED.layer` via `THREE_D_KF` (keyframes.ts) so normalisation does not drop them; `compositing3d` in `KNOWN_FEATURES` and stamped by `deriveRequires` for the main arrangement and sequences (`src/shared/scene3d/project.ts`). `normalizeProject` keeps the arrangement (and so `Layer.threeD`) whole, so no extra explicit copy was needed; the round-trip test proves it.
- CP2 VOR: `src/shared/vor/scene3dOps.ts` declares `scene3d.rasterise` and `scene3d.eval` (tolerance notes, real file+symbol checks), exported from registry.ts. Codex decision: NOT merged into `OPERATIONS`, same precedent as grade ops, because the registry contract requires a native FFmpeg export impl and a parity fixture per op, and the 3D pass is a CPU frame painted as a layer; merge when GPU parity fixtures exist (docs/benchmarks is outside Owns).
- CP3 CPU textures: normal map (tangent from UVs, +Y-up, `normalScale`), occlusion (R, multiplies ambient), emissive (sRGB x factor). The `normalTexture is not rendered` note is gone. Existing frame hash unchanged (`d2da14c8a421a7c8`).
- CP4 GPU: not started. The task requires the manager to record the G-GPU additive brief approval first; no record found. README states this.

## Tests (real output)
- `npm run typecheck`: clean.
- `test/scene3dProject.test.ts` 5/5; `test/scene3d.test.ts` 14/14; `test/vor.test.ts` + `colour-model` 18/18; keyframe/automation/migrate/oplayer group 138/138.
- Full `npm test`: tests 7157, pass 7145, fail 0, skipped 12. `npm run build`: OK. `npm run docs:map` regenerated MAP.md (was stale).
- No UI or commands changed, so the qaUi group was not run.

## Commits
3bff8ce14 (CP1), ea892e087 (CP2), CP3 + MAP + report in the final commit.

## Deviations / follow-ups
- Added 4 props to `KF_PROPS` also makes them visible to automation/midi-visual target lists (KF_PROP_NAMES consumers); their tests passed. Review if those lists should exclude 3D channels.
- Follow-up: CP4 (WebGL2 path, parity test under planning/hw.ps1) waits for the G-GPU approval; Manager stop not present, but no queue file was written because the task stays `ready` for CP4.
