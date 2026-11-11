# CODEX-REPORT: ARCH-codec-backends-and-build-profiles

Agent: claude-opus
Result: partial
Full report: planning/reports/ARCH-codec-backends-and-build-profiles.md

Journey status: unchanged (private profile, export defaults and UI identical).

Done: codec backend registry (45 backends, per-OS/per-profile permission, licence + patent status, macOS/Linux rows), resolver with capability fallback, workflow-category labels, internal encoder inventory with guard test, FFmpeg `--profile public-safe` build config, `npm run ffmpeg:audit` + dist.mjs public-safe gate, docs/legal/DISTRIBUTION-PROFILES.md.

Tests: codecBackends 16/16; full suite tests 3473, pass 3470, fail 1 (pre-existing encoderGolden AV1 rows from b1b07edb; fixed meanwhile by lane B 30e63ab9, re-run 22/22 incl. golden, 1 skip), skipped 2; typecheck clean; build ok. Real audit: both shipped FFmpeg binaries fail public-safe (as intended).

Follow-up: planning/queue/3495u2b-ARCH-codec-backends-packaging-and-wiring.md. Manager: delete planning/queue/3495u2a-FIX-encoder-golden-av1.md (superseded, cancelled).
