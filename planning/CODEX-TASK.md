## STATE (updated 2026-11-22 by Claude)
Last commit: (see git log) 3D-scene-render: scene3d core + CPU rasteriser
Done: cp1 audit, cp2 model/CPU/cameras/DOF/lights/PBR (no GPU), cp3 typecheck + scene3d 13/13 + README
Next action: run queue file 2150a10b-3D-scene-render-project-gpu.md (project format, VOR, textures, GPU after G-GPU approval)
Failing: none
Files in progress (uncommitted): none of this task

# Task

Status: done
Id: 3D-scene-render
Release: 1.8.4b
Lane: A
Model: opus
Agents: claude,cursor
Size: large
Overlap-ok: yes
Depends: 3D-contract
Owns: src/shared/scene3d/ (new: types, transform math, scene eval at t, validation, limits, README); src/shared/scene3d/cpu/ (pure-TS CPU reference rasteriser); src/renderer/src/preview/scene3d/ (WebGL2 GPU path reusing filtergl context patterns); src/shared/montage/model.ts + migrate.ts (optional threeD/camera/light fields + KNOWN_FEATURES + deriveRequires only); src/shared/vor/ (3D op registrations only); test/scene3d*.test.ts; docs/MAP.md if regenerated; planning/reports/3D-scene-render.md
Must-not-touch: 3D viewport/inspector UI (3D-UI); glTF/OBJ importers (3D-assets-export); node/expr packages; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; crypto/keyring internals; replacing Canvas2D flat compositor; OBS/libobs; PROJECT_VERSION bump beyond additive feature flags
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/scene3d*.test.ts (+ migrate tests if touched); fixtures: matrix/parenting/DOF/lights/PBR sample, CPU deterministic frames, GPU vs CPU tolerance doc, old-project round-trip, NaN/oversized reject; full npm test + build before final if last A feature of stage or CSS/tokens touched
Patent: none known â€” re-check PATENT-CHECKLIST at activation

# Goal
Ship **3D scene core**: layer 3D transforms, cameras (lens/focal + DOF), lights (point/spot/ambient/parallel) + shadows, PBR metallic-roughness basics, pure-TS CPU reference rasteriser (parity oracle + fallback), and WebGL2 GPU path behind `compositing3d` (manager G-GPU note from 3D-contract first). Fold old 4998c/d/e/f/g. Extend â€” never fork â€” existing WebGL2 device-loss patterns and animatable properties.

# Acceptance
- Scene eval at time t via existing keyframes; flat 2D layers unchanged when threeD off.
- CPU path deterministic across machines (documented float order); GPU tolerances documented per op (not byte-identical across GPUs).
- PBR: base colour, metallic, roughness, normal, emissive, occlusion, alpha modes; unsupported extensions noted visibly.
- Capability query â†’ CPU fallback when WebGL2/limits fail; flag off â†’ no 3D pass.
- Unknown fields round-trip; old projects open unchanged.
- Protected: scene temps/shadow maps never plaintext/shared cache; lock clears GPU/CPU caches.
- README + MAP: public interface; no Electron/React in pure `src/shared/scene3d`.

# Done when
Targeted tests quote real output; typecheck green; ledger gaps for scene/CPU/GPU/cameras/lights closed.

# Checkpoints
1. Audit 3D-contract + filtergl/VOR; confirm Owns disjoint from UI/import. Done when patch plan written; manager G-GPU recorded before GPU code.
2. Implement model + CPU + cameras/DOF + lights/PBR + GPU path. Done when acceptance fixtures pass.
3. Typecheck + targeted tests; MAP/README; commit.

# Manager rules (1.8.4b 3D + node + expressions)
- Project format additive only; protected plaintext forbidden; no GPL/AGPL; no OBS/libobs; no network without opt-in.
- Real-time audio thread never waits; video-only projects never start the audio service.
- Test windows on desktops 2/3/4; nothing in exposed-commands.json; decoy unchanged.
- PREP asks manager for runner version; R Depends PREP + R-release-1.8.4.

# Manager decisions
- Merge 4998câ€“g into this Id; one scene description; two back ends; flat compositor stays.
