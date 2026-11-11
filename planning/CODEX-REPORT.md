# CODEX-REPORT: ARCH-codec-public-safe-binary-and-estimates

Agent: claude-opus
Result: done
Full report: planning/reports/ARCH-codec-public-safe-binary-and-estimates.md

Journey: unchanged; the private profile has no output, path, cache or estimate change.
- cp1 c4bd5221: FFV1 segment priors are 8 bits/px in public-safe, with their own learned key `segbytes|ffv1|<enc>`. Private is byte-identical.
- cp2 cba4fb88: SVT-AV1 sha256 pinned and verified against all 12 cached archives. A real public-safe FFmpeg was built: ffmpeg:audit PASS (20 encoders), compliance:manifest PASS, and the montage tests pass against it.
- cp3 2ed3ea76: `npm run dist:public-safe` (Dev identity, `--publish never`). The shipped FFmpeg passes the audit, no static FFmpeg binary is inside, and the profile is baked. Nothing was published.
- cp4: full npm test 3658 tests / 3653 pass / 0 fail / 5 skip; typecheck clean; build ok; MAP regenerated. qa-engineer (sonnet): ready, no blockers, low test gaps deferred (listed in the report).
