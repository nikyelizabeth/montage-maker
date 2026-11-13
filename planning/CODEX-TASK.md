## STATE (updated 2026-11-13 by Claude)
Last commit: see git log (PLAN-3d-compositing commit)
Done: all checkpoints (task files, RELEASE-MAP, DEFERRED rows, report)
Next action: none; manager places planning/replan/proposed-tasks/1.8.4b files
Failing: none (planning only, no tests run)
Files in progress (uncommitted): none after commit

# Task

Status: done
Model: sonnet
Id: PLAN-3d-compositing

## Goal
Owner 2026-11-12 04:43 PT (ADDENDUM-OWNER-GAPS-2026-11-12.md): write the queue task files for a **3D compositing** release (After Effects / Fusion style) placed after 1.8.4 (version number set here; update planning/roadmap/RELEASE-MAP.md). Builds on the shared layers/masks/compositing (1.6.16), effects/motion + particles/3D titles (1.6.15) and the GPU compositor. Scope: 3D layer space (position/rotation/scale in X/Y/Z), cameras (lens/focal length, depth of field, camera animation, orbit/dolly tools), lights (point/spot/ambient/parallel, shadows), import of 3D models (glTF/GLB first; OBJ; FBX only if a licence-clean loader exists, else DEFERRED row), materials (PBR basics), 3D text/shape extrusion, 3D camera tracking hand-off from motion tracking, render to the video timeline with motion blur, GPU path with CPU fallback, offline/real-time parity. Planning only, no product code.

## How
Audit existing GPU compositor/layers/particles code first; reuse, never rebuild. One task per 1-3 hours with acceptance + tests + in-app check + security notes (protected projects: imported models encrypted like other media). Each UI task followed by a UIREVIEW. Model opus for GPU/renderer core, sonnet otherwise. Write planning/reports/PLAN-3d-compositing.md mapping every scope item to tasks.

## Owner 2026-11-12 19:07 PT (suite gaps, licence-free items only): also plan
- Node-based compositing (Fusion/Nuke style) as an alternative view of the same compositing graph: nodes for sources, merges, masks, colour, blur, keyers, transforms, trackers, 3D; caching per node; GPU path; parity with the layer view.
- Expressions: small sandboxed formulas driving any animatable property (wiggle, loop, link to another property, time/value maths, audio-envelope input via universal modulation); safe interpreter (no file/network access). Licence rule: own code or permissive (MIT/BSD/Apache/ISC) only; record in DEPENDENCIES; anything needing a paid/restricted licence -> DEFERRED row, do not build.
