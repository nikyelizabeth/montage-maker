## STATE (updated 2026-11-14 by Claude)
Last commit: see git log (SEC mmenc ffmpeg protocol cp3)
Done: cp1, cp2, cp3 for runFfmpegNow/runFfmpegBuffer (mmencInput.ts, mmencInput.test.ts 5/5)
Next action: follow-up planning/queue/3700s3fa-SEC-mmenc-ffmpeg-protocol-cp3b.md (ffprobe/runCapture, other localArgs callers, end-to-end access.ts test)
Failing: none
Files in progress (uncommitted): none of this task's

# Task
Status: done
Overlap-ok: yes (manager 2026-11-14)
Model: opus
Id: SEC-mmenc-ffmpeg-protocol
Release: 1.6.12 (manager 2026-11-14: moved from 1.6.11; design approved in planning/approvals/SEC-key-vault-process-cp1-APPROVED.md)
Lane: A
Overlap-ok: yes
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




## Manager 2026-11-14 16:48
SEC-key-vault-process core landed (handles, lease, vault skeleton + pipe, WER dump exclusion). Run after 3700s3f2 key-vault-wiring; check what the vault already covers and do only the remainder.
