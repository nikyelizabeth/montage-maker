Status: done
Model: sonnet
Id: 3600s3h3b
Release: 1.6.12
Lane: A
Size: small
Depends: 3600s3h3; owner has produced a public-safe FFmpeg build (profile public-safe) in vendor\ffmpeg-public-safe or equivalent
Owns: docs/SECURITY.md, docs/HANDOFF.md, scripts/ffmpeg/audit (only if the audit needs a path argument)
Must-not-touch: MMENC2 format, key handling rules, vendor\ffmpeg (full GPL dev build)

Goal: finish checkpoint 2 and 3 of 3600s3h3. The dev vendor ffmpeg is the full GPL build, so `npm run ffmpeg:audit` public-safe FAILs by design (176 disallowed encoders, --enable-gpl/libx264/libx265). cp1 (mmencOutput.test.ts 10/10) is already verified.

Checkpoints
1. Done when `npm run ffmpeg:audit` public-safe PASSes against the public-safe build, and the mmenc protocol (`ffmpeg -h protocol=mmenc`) is present in it.
2. Done when a byte scan of a sealed output written by that build shows no plaintext marker (reuse test/mmencOutput.test.ts approach).
3. Done when HANDOFF + SECURITY wording is confirmed and SEC-scratch-intermediates-rest is marked runnable.

Manager decisions: agents never run a full FFmpeg rebuild; the owner/manager supplies the public-safe binary. If it does not exist, report `Result: waiting` and do nothing else.
