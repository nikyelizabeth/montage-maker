# Task
Status: queued
Model: opus
Id: SEC-mmenc-ffmpeg-protocol
Release: 1.6.11
Lane: A
Size: large
Depends: 3600s3f
Owns: scripts/ffmpeg/ (patch + build), docs/CODEC-LICENSING.md, notices, src/main/ffmpeg.ts, tests
Must-not-touch: FFmpeg profile defaults, export defaults
Design: planning/design/NO-PLAINTEXT-ON-DISK.md section 3.1 stage 2
Gate: custom FFmpeg patch; manager review. Needs the FFmpeg build environment (MSYS2); if unavailable, `Result: blocked` naming it.

Goal: `mmenc:` protocol in the self-built FFmpeg reading MMENC2 and decrypting in-process; per-file key arrives through an inherited handle, never command line, env or disk.

Checkpoints
1. Patch (libavformat, LGPL-compatible), added to the corresponding-source archive and the notices. Done when: licence audit passes and the public-safe profile is unaffected.
2. Throughput/seek measurement vs the HTTP stage on the spike clips (4K and 1080p, moov-at-end). Done when: numbers in the report.
3. Switch input path to `mmenc:`; HTTP server kept only as fallback; leak and lock tests green.
