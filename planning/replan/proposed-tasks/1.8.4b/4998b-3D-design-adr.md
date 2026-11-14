# Task

Status: queued
Model: opus
Agents: claude-opus
Id: 3D-design-adr
Release: 1.8.4b
Lane: A
Size: medium
Depends: PQ8-refresh-1.8.4b; 1.6.19 and 1.6.20 released
Owns: docs/adr/ (new 3D ADR), docs/spec/ (new 3d-compositing spec), docs/MAP.md, planning/reports/3D-design-adr.md
Must-not-touch: product code (design only), stable checkout/data
Tests: docs check / MAP check only (no product code)
Output: ADR + spec commit sha, gate decision brief
Patent: none known; re-check planning/legal/PATENT-CHECKLIST.md

## Goal
Write the written design for the 3D pass BEFORE any code, then consult `senior-engineer` once (new render path, offline frame feed, protected frames). Cover: scene description schema (layer 3D transform, camera, lights, materials, meshes, units, handedness, coordinate system, rotation order, angle units), back ends (WebGL2 GPU + pure-TS CPU reference rasteriser/fallback), how 3D layers enter the existing flat compositor (a 3D comp renders to a texture/frame that is composited as one layer; flat layers untouched), offline export frame feed (reuse the existing generated-layer mechanism from 1.6.19 particles/3D titles; hidden render worker only if proven necessary), parity method and tolerances (CPU vs GPU, preview vs export, real-time vs offline), motion blur approach, caching, memory/texture budgets, device loss, capability query, protected-frame handling, feature flag `compositing3d`, VOR operation descriptions, project-format additions (optional fields only), tracking data contract (camera path + points JSON, versioned), and the node-graph/expression constraints that touch the scene model.

## Numbered checkpoints
1. Audit + draft. Done when the ADR cites the real files (`preview/compositor.ts`, `filtergl.ts`, `src/shared/vor/*`, `src/main/render.ts`) and states what is reused.
2. Gate brief. Done when the brief states whether G-GPU applies (additive pass behind a flag with CPU fallback) and asks the manager (not the owner) for approval; dependent tasks 4998e+ are marked "wait for approval" in the report.
3. Review. Done when senior-engineer findings are accepted/deferred in the report and the ADR is updated.
4. MAP. Done when docs/MAP.md is regenerated/checked.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit as "1.8.4b 3D: 3D-design-adr ... (Claude)"; update STATE before commit/stop.
