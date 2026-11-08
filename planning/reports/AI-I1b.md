Task: AI-I1b · Result: done

Changes:
- `src/shared/mediaIndex.ts`: `ANALYSIS_VERSION` 2; `quality` and `hashes` on `MediaAnalysis`; pure blur (Laplacian variance), clipping/exposure, resolution and length classes, dHash, Hamming, `groupNearDuplicates`, `qualityOf`, `mergeAnalysis` (unknown-field preservation); `analysisTerms` additions (blurry, underexposed, overexposed, 4k/full hd/hd/low resolution, short/long clip).
- `src/main/library/analyse.ts`: `qualityArgs` and a second small FFmpeg pass (3 or 6 evenly spaced 160x120 grey frames; images 1). Failure of this pass leaves quality out; cancel still stops.
- `src/main/library/indexer.ts`: stores `mergeAnalysis(old, new)`.
- `test/mediaIndex.test.ts`: 6 new/extended tests (generated frames, dHash/groups, terms + staleness, unknown-field round trip via `migrateIndex`, argument bounds, real FFmpeg run).
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`.

Commits: ef7aef5 AI: I1b: Tier 1 quality signals and near-duplicate hashes

Checks: `npm run typecheck` clean. `test/mediaIndex.test.ts` 10/10 pass. Full `npm test` / `npm run build` not run (not a stage-end row).

Agent findings: none consulted.

Deviations / open questions:
- Frames are evenly spaced samples (fps filter), not the exact `keyframes` times, to keep it one extra pass independent of the scene pass. dHash comparison needs equal frame counts, so near-duplicates match copies of similar length.
- `BLUR_LIMIT` 40, exposure thresholds (60% black / 40% white) are estimates, not tuned on real material.
- Duplicate-group UI is not part of I1b (only the pure grouping); V1 lists a "duplicate group list" in-app check, which needs a UI task.
- HANDOFF has no "Verification log" section; the Completed entry carries the test results.

In-app checks: none (no UI change; Tier 1 terms searchable in-app is a V1 check).

Manual checks needed: none.
