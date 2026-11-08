# Task

Status: queued
Model: sonnet
Id: PLAN-GPU-compositor-prototype

## Goal
After 1.6.12 is released, write the queue task files (file names 3699ya, 3699yb ... in execution order, after 3699-R-release-1.6.12 and before 3700) for the bounded GPU compositor feasibility prototype approved by the owner on 2026-11-04 17:31 (planning only; source: planning/roadmap/ADDENDUM-ENGINE-ARCHITECTURE-2026-11-04.txt and the assessment doc's prototype section). If 1.6.12 is not published yet, write Result: waiting and stop.

## Scope of the tasks to write (about 4-6)
- A GPU backend that executes the SA2 render plan offscreen for a subset: transforms, opacity, blend modes, colour adjustments, crossfade/wipe transitions, text; frames read back and encoded by FFmpeg; software-GL fallback for correctness; behind a flag, no user-visible change, ships inside 1.6.14 disabled.
- Measurement against the ARCH-3 baseline and fixtures (simple, 16-panel, keyframe-heavy).
- Success criteria (all required): parity PSNR >= 45 dB and max channel diff <= 2/255 (or explained and accepted); export >= 1.5x faster on GPU machines for the 16-panel and keyframe-heavy fixtures; without a usable GPU, correct output and not slower than 0.9x today or automatic FFmpeg use; peak memory not above today; bit-identical re-runs on one machine; GPU loss mid-export falls back and finishes.
- Final task writes docs/benchmarks/compositor-decision.md with the numbers and a recommendation. NO production adoption and NO migration: the owner makes a separate go/no-go decision.
- Model routing: sonnet for the backend/engine and the report, haiku for docs. Put the commit rule in every generated task.

Hardware accessibility (owner 2026-11-04 17:33; planning/roadmap/ADDENDUM-HARDWARE-ADAPTIVE-2026-11-04.txt): add to the success criteria: run on an integrated-GPU machine and a no-GPU machine (software fallback); the GPU path is an accelerator, never a requirement.

Track B (owner 2026-11-04 18:27): read planning/roadmap/ARCHITECTURE-READINESS.md (docs/spec/architecture-readiness.md once copied) before planning; add a short "Readiness check" to your report; record new constraints/extension points there; do not create new engines, task groups or releases without owner approval.

Suite-first order (owner 2026-11-06; planning/roadmap/OWNER-REORDER-2026-11-06.txt): the go/no-go decision from this prototype must be recorded before PLAN-1.6.19 (shared compositing) runs; the prototype ships disabled inside 1.6.14 as before.

Breadth-first order (owner 2026-11-06 03:35): this PLAN is renamed 3699y0 so it runs after 1.6.12 ships; its go/no-go must be recorded before PLAN-1.6.16 (shared compositing, file 4000).
