## STATE (updated 2026-11-21 by Claude)
Last commit: see git log (this task's commit)
Done: cp1 design + measurement + senior-engineer review; cp3 exception re-confirmed; cp2 blocked on FFmpeg patch/rebuild
Next action: follow-up 3706ie (mmenc shared-key patch, then wiring)
Failing: none
Files in progress (uncommitted): none after commit

# Task
Status: done
Model: sonnet
Id: SEC-scratch-intermediates-composites-webp
Release: 1.6.11
Lane: A
Size: medium
Depends: SEC-scratch-intermediates-composites-bg-impl
Owns: src/main/render.ts, src/main/animatedWebp.ts, src/main/protectedPaths.ts, src/main/segmentContainer.ts, tests, docs/SECURITY.md
Must-not-touch: MMENC2 format, key handling rules
Design: planning/design/NO-PLAINTEXT-ON-DISK.md 3.3

Goal: close the two exceptions recorded by SEC-scratch-intermediates-composites-bg-impl (report planning/reports/SEC-scratch-intermediates-composites-bg-impl.md): scene composites and animated WebP.

Manager decisions (already made):
- Scene composites are encoded in the export's own codec and stream-copied into the output (`-c:v copy`). The concat filter (`sealedConcatFilter`) re-encodes, so it is NOT an option (measured in test/bgSealed.test.ts: framemd5 differs). Do not change the user's codec or add a generation.
- Candidate route: a sealed composite per scene (`scratchFfmpegWrite`, fragmented MP4/MOV) and a join that never needs the concat demuxer to open `mmenc:` entries: either (a) one `-i` per composite through the concat *demuxer* fed by a sealed-input protocol list (needs per-entry key pipes in `mmenc`, a change to the reader, so first write a short design note and ask `senior-engineer`), or (b) encode the scenes of a protected multi-scene export directly into one sealed output per run (one compose with all scenes), if the composite cache is not needed for protected runs. Pick the safest, measure, record why.
- Whichever route: never a silent plain fallback; when a case cannot be sealed, the whole protected run keeps the documented restricted-folder fallback as one unit.
- Animated WebP: seal only together with a sharp-from-buffer decode (`protectedBuffer`) and a `localArgs` scratch result (mmenc lease); otherwise keep the recorded exception.

Checkpoints
1. Design note (route a or b) with measured cost. Done when: note in the report; `senior-engineer` consulted once.
2. Implement composites sealed. Done when: frame-equality test against the copy-join (decoded frames of the output), marker scan shows no plain composite in work/cache, SECURITY.md exception replaced by the measurement.
3. Animated WebP sealed or the exception re-confirmed. Done when: marker scan test or recorded exception.
4. Full `npm test` and `npm run build` green before the last commit.
