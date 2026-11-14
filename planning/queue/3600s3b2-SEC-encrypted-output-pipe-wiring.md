# Task
Status: queued
Model: sonnet
Id: SEC-encrypted-output-pipe-wiring
Release: 1.6.11
Lane: A
Size: medium
Depends: SEC-encrypted-output-pipe
Owns: src/main/render.ts, src/main/jobs.ts (protected output only), src/main/convert.ts, src/main/split.ts, src/main/library/outputs.ts, src/main/sealedOutput.ts, tests, docs/SECURITY.md (limits section)
Must-not-touch: MMENC2 format
Design: planning/design/NO-PLAINTEXT-ON-DISK.md section 3.2

Goal: use `runFfmpegSealed` (src/main/sealedOutput.ts, proven by test/sealedOutput.test.ts) so an export, conversion or split into a protected Library folder never exists as a plain file.

Manager decisions (already made): protected MP4/MOV are fragmented with moov first (faststart cannot go to a pipe); formats needing a seekable file (AVI, classic MP4, streamed WAV) stay on the restricted staging path with a visible note until 3600s3h (mmenc:) or 3600s3c scratch; deliverOutputs must accept an already-encrypted file (no second encryption, no plain copy).

Checkpoints
1. convert.ts and split.ts: when `library.domain` is set and the container is sealable, output through `runFfmpegSealed` into the job's staging as MMENC2; deliverOutputs adopts it. Done when: a test with a protected domain finds no plaintext marker in staging at any point (poll during run) and the Library item plays.
2. render.ts final encode/copy/parts into a protected destination: sealed output; `validate()` and chapter pass read the encrypted file through a stream (3600s3a registry), not a decrypted copy. Done when: export test to a protected folder passes, scan of staging finds no plain file.
3. Lock and cancel during each path leave no staging output. Done when: test per path.
