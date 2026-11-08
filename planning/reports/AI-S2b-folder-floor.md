Task: AI-S2b-folder-floor · Result: partial (measured; no change made, because no floor or margin separates correct from wrong on this data)

See `planning/REPORT.md` for the full table. Summary:

- Real-model cosine scores (23 unfiled items vs Nature and Words centroids): correct items (sunset-over-sea 0.804, sunset-clip 0.839) score the same as or lower than wrong ones (night-city 0.852, overexposed 0.861). The margin over the second-best folder overlaps too (correct 0.147 / 0.158, wrong 0.127–0.137).
- The synthetic images share a large common component, so cosine mostly measures "is a synthetic image".
- No code changed, no commit. Options: (1) centre vectors on the Library mean in `suggest.ts` and re-measure, (2) measure on real photos, (3) leave 0.75 / 0.8 and note the auto-sort risk in HANDOFF.
