## STATE (updated 2026-11-17 by Claude: all code/docs done; full npm test 5758/5748 pass/0 fail/10 skip, build ok, typecheck clean; report + CODEX-LOG written)
Remaining: ONLY run `planning/hw.ps1 check planning/app/checks/sec-sealed-j2k-intermediate.mjs` (denied in don't-ask mode so far) and fix anything it shows. Result partial until then.
Analysis for cp3 (no code changed): scene composites (compositePlan/build/produce, render.ts ~906 and ~2533) are lossy final-format files in dirs.cache (privateDir for protected), joined by concatCopy 'scenes' (~2604) then `-c:v copy`. Sealing needs sealed scratch writes in produce(), a sealed copy-join (sealedConcatCopy, container must be mp4/mov) and the sceneJoinArgs/composeArgs inputs of `prev`/`scene` laneFiles unchanged; a filter join would re-encode and is NOT frame-equal, so use the copy join only. If that cannot be proven equal, list composites as a SECURITY.md exception.
Part 2 so far: SECURITY.md lists the exceptions (bg pieces/joins/stacks plain; whole-run fallback cases); in-app check sec-sealed-j2k-intermediate.mjs now asserts no plain lane_* and only job-cache plain files. NOT run (planning/hw.ps1 check not executed this session). Bg pieces remain plain because compose reads bg.file as a plain -i; sealing them needs a scratchFfmpegTransform input in composeArgs.
Last commit: cp2 part 2 docs+check (see git log, subject "cp3b cp2 part 2")
Done: cp1 (sealedConcatFilter, laneSealedJoin 2/2). cp2 part 1 (render.ts): for a protected export every clip segment and transition is a per-run sealed scratch `s-*` file (`SegSeal`/`sealedSegments` map, `segSeal` set in prepareSegments; no cache reuse; transitions read their handles through scratchFfmpegTransform; lanes joined by sealedConcatFilter; files removed in the final cleanup). Whole-run fallback to cp1 behaviour (plain restricted segments + sealed copy-join lane) when any lane has >100 segments / non-mov-mp4 container, any piped still (HEIC/EXIF) or any masked (shaped) transition, because scratchFfmpegWrite has no stdin. typecheck clean; laneSealedJoin + laneSealed 5/5 pass.
Next action: cp2 part 2 - (a) background pieces/joins/stacks (encodeBgPiece, joinBackground, bg concatCopy in laneFilesFor) are still plain restricted cache files: seal them or list as exception; (b) run planning/app/checks/sec-sealed-j2k-intermediate.mjs via `planning/hw.ps1 check` (NOT run: Bash was denied in this session, so the in-app check is unverified); extend that check to assert no plain segment file in staging; (c) then cp3 scene composites (concatCopy 'scenes' ~line 2600) and SECURITY.md exceptions list, full npm test + build once.
Failing: none known; real protected export with sealed segments not yet exercised end to end
Files in progress (uncommitted): none after the cp2 part 1 commit

Status: ready
Model: opus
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
