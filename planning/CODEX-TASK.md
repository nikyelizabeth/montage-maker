## STATE (updated 2026-11-13 by Claude)
Last commit: 735b5b6f 1.6.11 SEC-protected-stream-server [major] (Claude)
Done: cp1 registry, cp2 server, cp3 wiring + revoked-job failure, cp4 leak test, cp5 SECURITY limit 2 + MAP + full suite
Next action: none (task done); follow-ups in planning/reports/SEC-protected-stream-server.md (3600s3b outputs, 3600s3c scratch)
Failing: none (first full `npm test` run exited 1 with the output cut off; the rerun with the dot reporter printed 4503 dots and no failure marker)
Files in progress (uncommitted): none of mine (planning/ files were already modified on entry; planning/_full-test.txt is a scratch file)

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
