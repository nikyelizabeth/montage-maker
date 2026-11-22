# Task

Status: queued
Id: IMG-graded-export-speed
Release: 1.7.2
Lane: A
Model: sonnet
Agents: claude
Size: medium
Depends: IMG-large-budget
Owns: src/main/imageStudio.ts, src/shared/imageBudget.ts, src/shared/colour/bake.ts (exact-parity speedups only), a worker for sliced grade maths, test/image-large-budget*.test.ts
Must-not-touch: stable checkout/data; runner/release scripts; queues; docs/automation/exposed-commands.json; second decode pipeline

# Goal
Colour-graded quick-edit export of a 24 MP still takes ~114 s (~4,800 ms/MP). Bring it to a few seconds per MP without changing output bytes versus the preview maths.

# Checkpoints
1. Profile applyGradeRgba8 / applyQuickFilterRgba8; remove per-pixel tuple allocation with identical results. Done when a parity test shows byte-identical output vs the old function on a random 1 MP buffer, and ms/MP is quoted.
2. Run slices on a worker pool (existing image worker pattern) sized by Budget.threads. Done when a 24 MP graded export is measured and IMAGE_EXPORT_MS_PER_MP is lowered to measured + 25%.
3. Typecheck + test/image-large-budget.test.ts + image-quick-edit tests; full npm test + build before last commit.

# Manager decisions
- Preview/export parity is binding: no LUT approximation. Protected stills stay refused for plain export.
