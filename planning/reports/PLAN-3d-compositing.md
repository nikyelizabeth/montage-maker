# PLAN-3d-compositing report

Agent: Claude
Result: done
Date: 2026-11-13

## What was done
Planning only, no product code. Wrote the 1.8.4b release task files (3D compositing + node-based compositing + expressions) to `planning/replan/proposed-tasks/1.8.4b/` (overview, 28 build/review tasks 4998a-4998zd, 4 gate files 4999a-d in `gates/`), updated `planning/roadmap/RELEASE-MAP.md` and added two rows to `planning/roadmap/DEFERRED-FEATURES.md`. Nothing was built, run or tested; no checks apply to this task.

## Audit (what exists, what is reused)
Preview compositor is Canvas2D + a WebGL2 filter pass (`src/renderer/src/preview/compositor.ts`, `filtergl.ts`, `transitiongl.ts`); export is FFmpeg graphs (`src/main/render.ts`); `src/shared/vor/*` holds descriptive GPU-op contracts; ADR `docs/adr/2026-11-06-arch-gpu-rendering.md` defines gate G-GPU. No 3D, glTF/OBJ, cameras/lights, extrusion, particles, node graph or expression interpreter exists in `src/` (grep). Particles/3D titles/shape layers are planned in 1.6.19 and the layer stack in 1.6.20, so this release depends on them landing first. Motion tracking is 1.8.18 (after this release).

## Scope item -> task map
| Scope item | Task(s) |
|---|---|
| Dependency refresh (PQ-8) | 4998a |
| Architecture, gate brief, senior-engineer review | 4998b |
| 3D layer space (position/rotation/scale XYZ), scene model | 4998c |
| CPU fallback + parity oracle | 4998d |
| GPU path (WebGL2) with CPU fallback | 4998e |
| Cameras (lens/focal length), DOF, camera animation, cuts | 4998f |
| Orbit/dolly tools, 3D viewport | 4998m (+ review 4998n) |
| Lights (point/spot/ambient/parallel), shadows, PBR materials | 4998g |
| glTF/GLB import | 4998h |
| OBJ import; FBX -> DEFERRED row | 4998i |
| 3D text/shape extrusion | 4998j |
| Motion blur | 4998k |
| Render to video timeline, preview/export parity, jobs, cache | 4998l |
| Inspector UI for camera/light/material/import | 4998o (+ review 4998p) |
| 3D camera tracking hand-off from motion tracking (consumer side; producer in 1.8.18) | 4998q |
| Node-based compositing: model, engine + per-node caching + GPU, UI | 4998r, 4998s, 4998t (+ review 4998u) |
| Expressions: interpreter, bindings incl. audio-envelope via universal modulation, UI | 4998v, 4998w, 4998x (+ review 4998y) |
| Protected-project security verification | 4998za |
| Offline/real-time, CPU/GPU, preview/export, layer/node parity suite | 4998zb |
| Help + tutorials | 4998zc |
| Flag, health, debts | 4998zd |
| Gates | 4999a REVIEW, 4999b QA, 4999c prep, 4999d R-release |

## Decisions (Codex-style "decision + reason", all also in 00-overview.md)
- **Version label 1.8.4b**: no free semver slot between 1.8.4 and 1.8.5 (1.8.5-1.8.28 assigned). RELEASE-MAP updated; the manager picks the runner `-Version` at prep. Numbers 4998a-4998zd / 4999a-d sort between 1.8.4 (4997) and 1.8.5 (5000).
- **Additive architecture**: one scene description, two back ends (WebGL2 + pure-TS CPU reference), no new process; 4998b decides whether the offline frame feed needs a hidden render worker and has senior-engineer review it first. Manager (not owner) approves the G-GPU gate brief before 4998e.
- **FBX deferred** (proprietary format, no verified licence-clean loader; owner export notes keep FBX out); Draco/meshopt decided in 4998h under permissive-licence and bounds rules.
- **Tracking**: consumer-only data contract here; the solver and "tracker -> 3D camera" button stay in 1.8.18 (4998q adds a hand-off line to PLAN 5520). No fake tracker shipped.
- **Node view** is a view of the same compositing data (lossless mapping, node-only badge when a graph cannot show as layers), one evaluator.
- **Expressions**: own safe interpreter, no eval/Function, budgets, deterministic seeded wiggle; licence rule (own code or MIT/BSD/Apache/ISC; paid/restricted -> DEFERRED).
- UIREVIEW queued after each Size medium/large UI task (4998m, 4998o, 4998t, 4998x) per owner rule; one fix round max.
- Models: opus for GPU/renderer core, node engine, bindings and large UI; sonnet for parsers, security tests, small UI; haiku for help.

## Needs owner
Nothing blocks. FBX licence and the release version number are flagged (DEFERRED row "Yes (licence)"; version = manager).

## Not done / follow-ups
- Files are proposals; the manager places them in planning/queue (runner rule). Release gates stay in queue-hold until prep.
- No product-code or harness checks were run (planning-only task).
