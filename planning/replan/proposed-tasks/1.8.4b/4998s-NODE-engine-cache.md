# Task

Status: queued
Model: opus
Agents: claude-opus
Id: NODE-engine-cache
Release: 1.8.4b
Lane: A
Size: large
Depends: NODE-model; 3D-gpu-renderer
Owns: src/shared/compgraph/eval.ts and cache.ts (new), src/renderer/src/preview/ (graph evaluator hook), test/compgraphEval*.test.ts
Must-not-touch: stable checkout/data, flat compositing behaviour, encoder paths
Tests: typecheck; `test/compgraphEval.test.ts` (evaluation order, per-node cache hit/miss by content hash, invalidation on upstream change only, memory budget eviction, protected cache cleared on lock); layer-view vs node-view parity on all NODE-model fixtures within tolerance
Output: commit sha, parity + cache numbers
Patent: none known

## Goal
One evaluator for the compositing graph (layer view and node view call the same code): topological evaluation with per-node result caching keyed by a hash of node params + input hashes + time, bounded GPU/CPU memory budget with eviction, GPU path with CPU fallback per node type, deterministic results, preview at proxy resolution and export at full resolution through the same graph. Caches are profile-scoped, memory-only or encrypted for protected projects, cleared on lock (no shared cache, no cross-profile reuse).

## Numbered checkpoints
1. Evaluator. Done when graphs evaluate to the same pixels as the layer stack renderer for every fixture within tolerance.
2. Cache. Done when editing one node re-renders only downstream nodes (counter test) and eviction respects the budget.
3. Protected + cancel. Done when lock/cancel clears caches and no plaintext reaches disk (tests quoted).

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit as "1.8.4b 3D: NODE-engine-cache ... (Claude)"; update STATE before commit/stop.
