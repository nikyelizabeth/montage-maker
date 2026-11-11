# Proposed task (from 3514k, 2026-11-11, claude-opus) — for the manager to place (suggested: inside or after 3514n render graph + planner)

Status: proposed
Model: opus
Agents: claude-opus
Id: PERF-export-shared-scale-and-loop-segments
Lane: A
Size: medium
Depends: 3514n (render graph + planner), or standalone in src/main/sceneGraph.ts if 3514n is not ready
Owns: src/main/sceneGraph.ts, src/main/graphs.ts, test/sceneGraph*.test.ts, docs/benchmarks/media-cache-intermediate.md (results section)
Must-not-touch: export defaults, project format, encoders, preview/export parity tests (they must keep passing unchanged)

## Why (measured, docs/benchmarks/media-cache-intermediate.md §5)
16 panels of one 540p source: today's shape (1 decode + split + per-panel scale) = 2.39 CPU-s, 127 MB. Scaling once before
the split = 0.73 CPU-s, 91 MB (3.3×). A looping 1 s segment decoded once and repeated = 0.09 CPU-s vs 1.77 CPU-s when each
panel re-decodes it (~20×, RSS 909 → 84 MB).

## Checkpoints
1. Scale-before-split: when every lane of a shared source in a scene has the same target size, crop and flip, emit one
   scale before `split=`. Done when: a sceneGraph unit test shows the graph string has one scale for N same-size lanes and
   N scales for mixed sizes, and the export parity fixtures (docs/benchmarks/parity-fixtures.json) render bit-identical
   or within the existing tolerance.
2. Loop segment reuse: when a lane loops a segment shorter than the scene, decode it once (`loop` filter with frame count
   = segment length) instead of re-reading the input. Bounded by a memory cap (frames × frame size ≤ 512 MB, else fall
   back to today's path). Done when: unit test for the cap fallback + parity fixture with a looped panel passes.
3. Measure: `npm run cache:bench -- --part share` plus one real 16-panel export timing before/after, in the report.

## Manager decisions already made (3514k)
- No new format; this is an export-graph optimisation only.
- Fallback to today's graph whenever a condition is not met (safest option).
- Memory cap 512 MB for held frames.
