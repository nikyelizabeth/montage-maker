# CODEX-REPORT — LEGAL-public-safe-ffmpeg-release-profile-rest

Agent: claude-opus
Result: done (follow-up 3600os2c queued for a release blocker found at the end)

Journey status: private/dev builds unchanged (args pinned). Public-safe release builds: H.264/AAC export via Windows encoders works; FFmpeg-made JPEG stills (video thumbnails, strips, previews) fail because mjpeg is not in the public-safe binary → 3600os2c.

Summary: public-safe FFmpeg rebuilt with Media Foundation (audit PASS, 22 encoders incl. h264_mf/aac_mf, hashes in CODEC-LICENSING.md); "Uses Windows encoder" badge + help + all-themes shots; About LGPL screenshots; SBOM regenerated with the public-safe binary; Edit master hidden in public-safe; dist:release packaged and `ffmpeg:release-gate` PASS.

Tests: typecheck clean; full suite 4797 tests, 4786 pass, 4 fail in test/mediaTabPreviewsPackaged.test.ts (uses the public-safe dist/ package; after a fixture fix 2 real failures remain: "video thumb missing", "Default encoder for format image2 (codec mjpeg) is probably disabled") → fixed by 3600os2c. build ok.

Full report: planning/reports/LEGAL-public-safe-ffmpeg-release-profile-rest.md
