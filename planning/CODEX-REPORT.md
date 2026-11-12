# FIX-UIREVIEW-UX-export-several-versions (3514nbb1a)

Agent: claude-opus
Result: done

Journey status: video export with "Also make" (main + 720p + vertical) passes end to end at 1366x768 and 1440x900 on the GPU (NVENC) and CPU (x264) paths; every file decodes at its own size; nothing regressed.

- Item 1 (medium): the Normal summary line now names the estimate's encoder ("CPU (x264)" / "NVIDIA NVENC on …"), from one source (`est.encoderLabel` → `estimateParts` → `withEstimate`).
- Item 2 (medium): "Video length" reads "3 videos · 0:03 each · 1920×1080, 1280×720, 608×1080 · 30 fps · …" (`BatchEstimate.dims`, `estimateSizesText`).
- Item 3 (low): footer and summary say "≈ 3.1 MB for 3 files".
- Item 5 (low): "Also make" stays greyed out for Part / Each panel, ticks kept, reason in its "i".
- Tests: exportVersions + exportNormalView 15/15; typecheck clean; build ok; full npm test 3889 tests, 3886 pass, 0 fail, 3 skipped. Harness 32/32 at both sizes, 7 themes shot.
- Deviation: src/shared/exportGoals.ts (not in Owns) changed: `withEstimate` takes the estimate encoder.
- Follow-up: planning/queue-hold/3514nbb1b-POLISH-export-versions.md (items 6, 7, long GPU label, disabled-state shot).

Full report: planning/reports/FIX-UIREVIEW-UX-export-several-versions.md
