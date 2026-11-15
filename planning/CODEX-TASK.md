## STATE (updated 2026-11-14 by Claude)
Last commit: f7a617076 SEC mmenc cp3b-2 (final cp3/cp4 commit follows)
Done: cp1, cp2, cp3, cp4 (report planning/reports/SEC-mmenc-ffmpeg-protocol-cp3b.md)
Next action: none; vault-backend variant of the access test is part of the queued vault chain (3700s3fa/s3g/s3h).
Failing: none (rtEngine multicore timing flakes under 8-way load, passes alone)
Files in progress (uncommitted): none

Status: done
Model: opus
Id: SEC-mmenc-ffmpeg-protocol-cp3b
Release: 1.6.12
Lane: A
Size: medium
Depends: SEC-mmenc-ffmpeg-protocol
Owns: src/main/ffmpeg.ts, src/main/mmencInput.ts, src/main/protectedPaths.ts, src/main/library/access.ts, src/main/protectedStreams.ts, src/main/render.ts, src/main/mix.ts, src/main/proxies.ts, src/main/projectPreviews.ts, src/main/extract.ts, tests, docs/HANDOFF.md, docs/SECURITY.md
Must-not-touch: FFmpeg profile defaults, export defaults, scripts/ffmpeg/
Design: planning/design/NO-PLAINTEXT-ON-DISK.md section 3.1 stage 2; reviewed design in planning/reports/SEC-mmenc-ffmpeg-protocol.md

Goal: finish the switch to `mmenc:` so the loopback HTTP server is only a fallback in practice. cp3 (done) converted runFfmpegNow and runFfmpegBuffer.

Checkpoints
1. ffprobe/`runCapture`: confirm the probe/ffprobe binary has `mmenc:` (same build) and pass `{ mmenc: true }` with a probe for that binary. Done when: a test probes a protected item through ffprobe with no HTTP server started (`streams.active` stays 0).
2. Other spawn sites that call `localArgs` (grep `localArgs\(` and `spawn(` in render.ts, mix.ts, proxies.ts, projectPreviews.ts, extract.ts, stillFrame.ts, split.ts, covers.ts, library/analyse.ts, sealedOutput.ts): use the shared `keyStdio` + `deliverKeys` helpers and opt in. Done when: grep shows every `localArgs` caller either opted in or listed as an intentional HTTP user with a reason.
3. Real end-to-end test through `access.ts` (real keyring + vault backend, a protected item, `runFfmpegBuffer` and a lock mid-job): the child is dead before the job settles, no output, `streams.active` 0, leak scan under TEMP clean. Done when: green.
4. Cleanup noted in the report: the MaxListenersExceededWarning in protectedStreams.ts (one close listener per slice). Update SECURITY.md and HANDOFF so the "no loopback" claim matches what is converted.

Manager decisions (already made)
- Per input one pipe (fd 3+k), cap 16 mmenc inputs per process, excess inputs use HTTP.
- Key derived in main via cryptoBackend.derive; moving it into mm-vault only changes `mmencInput()` in library/access.ts.
- Lock = kill the child (revoked() true first), never rely on the key wipe.
- Fallback to HTTP when the binary has no working mmenc (functional probe) or `MM_MMENC=0`.
