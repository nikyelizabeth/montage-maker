## STATE (updated 2026-11-17 by Claude)
Last commit: cp1 (see git log, subject "cp3b cp1")
Done: cp1 - `sealedConcatFilter` (segmentContainer.ts): sealed segments -> one `-i mmenc:` each -> concat FILTER -> sealed FFV1 fragmented-capable .mov lane. test/laneSealedJoin.test.ts 2/2: decoded frames equal the plain copy-join for 3 segments (53 ms) and 60 segments (284 ms; 60 key fds work).
Next action: cp2 - write segments sealed for protected exports. In render.ts: encodeSegment/encodeJoin (lines ~374-460) write `part` then rename into the cache; for `sealScratch` runs write per-run scratch `s-*.mov` via scratchFfmpegWrite (no cache reuse), keep a Map seg.file -> sealed path, then in laneFilesFor (~2125) use sealedConcatFilter over the sealed segment paths instead of sealedConcatCopy; encodeJoin inputs a/b must be read through scratchFfmpegTransform. bg pieces (concatCopy at ~2122) likewise. Then check planning/app/checks/sec-sealed-j2k-intermediate.mjs via planning/hw.ps1 check.
Failing: none
Files in progress (uncommitted): none after the cp1 commit

Status: ready
Model: sonnet
Id: SEC-scratch-intermediates-sealed-segments-cp3b
Release: 1.6.12
Lane: A
Overlap-ok: yes
Size: large
Depends: SEC-scratch-intermediates-sealed-segments-cp3 cp1 (commit cf6af1013)
Owns: src/main/render.ts, src/main/ffmpeg.ts, src/main/scratch.ts, src/main/mmencOutput.ts, src/main/segmentContainer.ts, tests, docs/SECURITY.md
Must-not-touch: MMENC2 format, key handling rules, export defaults and output formats a user chose
Design: planning/design/NO-PLAINTEXT-ON-DISK.md 3.3

Goal: finish cp2 and cp3 of the sealed-segments task. cp1 is done: `lane_*` files of protected exports are sealed scratch (`segmentContainer.sealedConcatCopy`, parity test `test/laneSealed.test.ts`).

Problem found in cp1: lanes are joined by the concat DEMUXER with `-c copy`, which reads plain segment files from the private cache. Once segments are sealed (cp2), the demuxer cannot open `mmenc:` entries (each needs its own key fd), so a lane of sealed segments needs another join.

Manager decisions (already made by the agent):
- Seal segments per run (scratch `s-*` files), not in the cache: protected exports never reuse cached segments across runs (the private cache stays plain only until this lands).
- Lane join of sealed segments: one `-i mmenc:` per segment through `scratchFfmpegTransform` and the `concat` FILTER into FFV1 (lossless, frame-exact) or a fragmented copy if a measured parity test proves the stream-copy equal; measure the cost on a 3-clip and a 60-clip lane first and record it. Do not change the compose commands' output.
- Lanes over 500 segments, and non-.mov/.mp4 segment containers, stay plain restricted files: list them in SECURITY.md.

Checkpoints
1. Measure and pick the sealed lane join (filter vs copy); done when a test shows decoded frames equal to the plain lane for 3 and 60 segments.
2. Segment files (encodeSegment, encodeJoin, bg pieces) written sealed for protected exports and joined into sealed lanes. Done when `planning/app/checks/sec-sealed-j2k-intermediate.mjs` (run via `planning/hw.ps1 check`) sees no plain segment/lane file in staging and a lock mid-run leaves nothing.
3. Scene composites sealed the same way; SECURITY.md lists only exceptions that could not be proven equal; full npm test + build once.
