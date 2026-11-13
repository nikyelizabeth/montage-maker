## STATE (updated 2026-11-13 by Claude)
Last commit: see git log (SEC-encrypted-output-pipe cp1-cp3)
Done: cp1, cp2 (fragmented moov-first, faststart impossible on pipe), cp3 on src/main/sealedOutput.ts
Next action: wire runFfmpegSealed into convert/split/render (queue 3600s3b2)
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: sonnet
Id: SEC-encrypted-output-pipe
Release: 1.6.11
Lane: A
Size: medium
Depends: 3600s3a
Owns: src/main/render.ts, src/main/jobs.ts (protected output only), src/main/library/outputs.ts, src/main/chunked.ts (ChunkedWriter use only), tests, docs/SECURITY.md (limits section)
Must-not-touch: MMENC2 format
Design: planning/design/NO-PLAINTEXT-ON-DISK.md section 3.2

Goal: an export/conversion/split saved into a protected destination never exists as a plain file: FFmpeg writes to pipe:1, main seals with ChunkedWriter.

Manager decisions: seek-free containers (MKV, TS, fragmented MP4, audio) first; classic MP4 faststart via a second `-c copy` pass over the encrypted fragmented file; if neither fits, ephemeral-key scratch (3600s3c) is used, never plain temp.

Checkpoints
1. Pipe output for MKV/TS/frag MP4/audio. Done when: output decrypts and ffprobe reads it; no plain output file in staging (marker scan test).
2. Two-pass faststart. Done when: final file has moov first and was never plain on disk.
3. Cancel/lock/failed FFmpeg leave no `.part` plaintext and no partial output. Done when: tests for each.
