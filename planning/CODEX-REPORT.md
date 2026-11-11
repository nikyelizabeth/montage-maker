# CODEX-REPORT: ARCH-codec-backends-packaging-and-wiring

Agent: claude-opus
Result: partial
Full report: planning/reports/ARCH-codec-backends-packaging-and-wiring.md

Journey status: unchanged (private profile output, cache keys, defaults and UI identical; encoder golden green).

Done: cp1 packaging per profile (public-safe ships vendor/ffmpeg-public-safe, audited before/after, static FFmpeg binaries excluded and app.asar scanned, profile baked via __MM_BUILD_PROFILE__); cp2 backend probe (-encoders cached with format tests, AV1 CPU pick from registry); cp3 public-safe lossless temp → FFV1 (real MKV round trip pixel-exact); cp4 export harness per backend (19 pass, 3 named skips); cp5 `npm run compliance:manifest` (private PASS, public-safe vs today's vendor FAIL with 180 encoders + GPL flags). qa-engineer (sonnet) blockers fixed (asar scan, public-safe cache key).

Not done: segments → FFV1 (FFV1 cannot be muxed into the .mp4 segment chain; needs container change incl. bgSegments.ts); real public-safe binary (SVT-AV1 download HTTP 406).

Tests: typecheck clean; full npm test 3550 / pass 3545 / fail 0 / skipped 5; build OK.

Follow-up: planning/queue/3495u2c-ARCH-codec-public-safe-segments-and-binary.md.
