Task: PLAN-1.6.3 · Result: done

Changes: 15 new files in `planning/queue/` (planning only, no product code, nothing committed).

| File | Covers CSV rows |
|---|---|
| 3010-K1a-keyframes-core | K1 / ED-K1 (model, interpolation, ops) |
| 3015-K1b-keyframes-export | K1 / ED-K1 (FFmpeg export, Preview integration, parity) |
| 3020-K2-keyframes-ui | K2 / ED-K2 |
| 3030-K3-ken-burns | K3 / ED-K3 |
| 3040-K4-clip-speed | K4 / ED-K4 (+ audio pitch/sync limitation) |
| 3050-K10-timeline-markers | K10 / ED-K10 |
| 3055-E1a-essential-trim | E1 (split) / ED-E1a (quotes full E1 original) |
| 3060-E3-blade-select-right | E3 / ED-E3 |
| 3065-Q2-preview-quality | Q2 / ED-Q2 (moved earlier; proxy badge) |
| 3070-PA-paste-attributes | ED-PA |
| 3075-NOTES-project-notes | ED-NOTES |
| 3080-PERF-editing-performance | ED-PERF |
| 3097-QA-1.6.3 | gate |
| 3098-prep-1.6.3 | gate |
| 3099-R-release-1.6.3 | gate (Kind: release, Version 1.6.3) |

Coverage: all 11 CSV rows with release 1.6.3 are covered.

Commits: none. Checks: not applicable (no code).

Deviations / open questions:
- 11 rows became 12 feature tasks (K1 split in two), over the ~10 guideline. Risky: K1b, K4, PERF.
- Proposed split: keep 1.6.3 = K1a, K1b, K2, K3, K10, E1a, E3; move K4, Q2, PA, NOTES, PERF to a following release (Q2 before PERF; PA needs K1). 1.6.4 is taken by MP-3, so the new number is the owner's call. Wrote one release as instructed.
- E1a skips the existing scene end-drag ripple/roll.

In-app checks: none. Manual checks needed: review the split proposal.
