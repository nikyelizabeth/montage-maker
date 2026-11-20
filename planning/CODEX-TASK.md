## STATE (updated 2026-11-19 by Claude)
Last commit: 735b5b6fc 1.6.11 SEC-protected-stream-server (report 83f6669a1)
Done: checkpoints 1-5 (stale re-promotion closed; test/protectedStreams.test.ts 6/6 pass re-run)
Next action: none, task done.
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: sonnet
Id: SEC-protected-stream-server
Release: 1.6.11
Lane: A
Size: large
Depends: none
Owns: src/main/library/access.ts, src/main/protectedPaths.ts, new src/main/protectedStreams.ts, src/main/ffmpeg.ts (input URL only), test/protectedStreams.test.ts, docs/SECURITY.md (limits section), docs/MAP.md
Must-not-touch: MMENC2 format, key handling rules, stable data
Design: planning/design/NO-PLAINTEXT-ON-DISK.md sections 3.1, 3.4 (read first; spike planning/spikes/crypto-io/)

Goal: FFmpeg/ffprobe read protected Library items through a loopback Range server (127.0.0.1, random per-input token, protocol whitelist) instead of a staged plaintext copy. Keep the temp-copy path as a fallback behind a setting for inputs that fail.

Manager decisions (already made): HTTP stage first, `mmenc:` later (3600s3h); token on command line accepted in stage 1; registry closes readers on lock (a key wipe alone does not stop them).

Checkpoints
1. `ProtectedStreamRegistry`: issue/revoke token, open `EncryptedReader`, per-domain close on lock/cancel, revoked flag. Done when: unit test shows a revoked/locked stream serves zero further bytes and wrong token gets 404.
2. Server (HEAD/GET/Range, Content-Length, destroy on error). Done when: ffmpeg decodes moov-at-end and faststart clips through it (test with a small generated clip).
3. Wire `local()` for ffmpeg/ffprobe/thumbs/proxies/peaks/split/convert; job runner marks a job failed and deletes output if its stream was revoked, even when FFmpeg exits 0. Done when: lock mid-job test fails the job and leaves no output.
4. Leak test: marker content in a protected file never appears under %TEMP% or the app data folder during preview, export, conversion and split. Done when: the test passes and fails if the old staging path is used.
5. SECURITY.md limit 2 updated; MAP regenerated; typecheck, relevant tests, then full npm test once at the end.
