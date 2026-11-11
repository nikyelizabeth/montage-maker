# CODEX-REPORT: ARCH-codec-public-safe-segments-and-binary

Agent: claude-opus
Result: partial
Full report: planning/reports/ARCH-codec-public-safe-segments-and-binary.md

Journey status: unchanged. In the private profile, segment paths, x264 args, cache tags and the disk estimate are identical, and the goldens are green.

Done:
- **cp1:** public-safe montage segments are FFV1 in `.mov`, covering every segment, background, lane and chunk path. They are made on the CPU with cache tag `ffv1`. MKV was rejected because it duplicated 12-13 of 107 frames after overlay, as measured.
- **cp2:** a real public-safe 2-clip montage gives FFV1 `.mov` segments, and the output probes as AV1 (libaom) and as VP9 .webm.
- **cp5:** QA blocker fixed: the disk preflight now sizes FFV1 segments at 8 bits/pixel (10 for HDR) via `segmentBitsPerPixel`, and private stays at 0.12. Also added 23.976 fps and HDR-tag checks. Full test suite, build and MAP done.

Not done:
- **cp3 blocked:** the SVT-AV1 source download still returns GitLab HTTP 406, so there is no real public-safe binary.
- **cp4 skipped:** it depends on cp3.
- The UI estimator priors for FFV1 are outside this task's Owns.

Tests:
- typecheck clean.
- Full npm test: 3570 tests, 3565 pass, 0 fail, 5 skipped.
- Targeted run after the QA fix: 55/55 pass.
- Build OK.

Follow-up: planning/queue/3495u2ca-ARCH-codec-public-safe-binary-and-estimates.md.
