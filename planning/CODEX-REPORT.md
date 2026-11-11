# CODEX-REPORT: RESEARCH-codec-alternatives-feasibility

Agent: claude-opus
Result: partial (follow-ups 3514eb, 3514ec queued)
Full report: planning/reports/RESEARCH-codec-alternatives-feasibility.md

Journey: no creator journey changed (research only, no product code).
Delivered: docs/legal/CODEC-ALTERNATIVES.md (packaged-binary audit, backend fit, 25-row decision matrix, ranked recommendation, counsel questions), docs/benchmarks/codec-alternatives-1.6.10.md (6 benchmark sets, real runs), `npm run codec:audit` / `npm run codec:bench`.
Top finding: every packaged Windows build still ships three unused FFmpeg builds (gyan 6.1.1 with Media Foundation encoders, ffprobe 4.0.2 x64+ia32, ~191 MB) through build.asarUnpack -> 3514eb.
Recommendation: (1) 3514eb drop unused binaries; (2) royalty-free-implementation masters DNxHR/FFV1/image sequence (+CineForm), proposed task in planning/replan/proposed-tasks/; (3) re-queue 3514d backend registry + build-time profile, with OpenH264 and Media Foundation as optional backends pending counsel.
Not done -> 3514ec: primary-source licence quotes (no web access this session), editor import tests, Chromium/no-proprietary ffmpeg.dll test, long quiet-PC runs.
Tests: no src/test changes; no typecheck/test run needed. All benchmark commands' real output in planning/reports/codec-bench-*.md.
Manager: re-queue 3514d (superseded, never landed); F3 FFmpeg configure line contains a local user path (lane B build owner).
