Status: queued
Model: opus
Id: 3600s3h3
Release: 1.6.12
Lane: A
Size: small
Depends: owner has run `npm run build:ffmpeg` after commit of 3600s3h2 (vendor ffmpeg lists `mmenc_header` in `ffmpeg -h protocol=mmenc`)
Owns: scripts/ffmpeg/patches/mmencproto.c, src/main/mmencOutput.ts, test/mmencOutput.test.ts, docs/SECURITY.md, docs/HANDOFF.md
Must-not-touch: MMENC2 format, key handling rules

Goal: verify and finish the sequential sealed output written in 3600s3h2 (report planning/reports/3600s3h2.md).

Checkpoints
1. Done when `node --import ./test/ts-hooks.mjs --test test/mmencOutput.test.ts` passes all 6 (none skipped) with the rebuilt binary; fix any C compile/logic error found. Add a test that a seek-back muxer (e.g. classic mp4 via raw `-f mp4` without movflags) fails and leaves no dst/.part.
2. `npm run ffmpeg:audit` public-safe PASS; byte scan shows no plaintext marker.
3. HANDOFF + SECURITY updated; SEC-scratch-intermediates-rest becomes runnable (callers use NUT/Matroska for AVI/GIF/WAV intermediates).

Manager decisions: sequential only (no chunk rewrite, GCM nonce reuse); never fall back to plain; no agent-run full FFmpeg rebuild.
