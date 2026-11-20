## STATE (updated 2026-11-20 by Claude)
Last commit: d6f2f9505 FIX-renderPictureStream-overlay-range (fix already on HEAD)
Done: cp1 cause named, cp2 test fixed, cp3 assertions unchanged; re-verified renderPictureStream 1/1 pass
Next action: none, task done
Failing: none
Files in progress (uncommitted): none from this task

# Task
Status: done
Model: sonnet
Agents: claude
Id: FIX-renderPictureStream-overlay-range
Release: 1.6.12
Lane: A
Size: small
Depends: FIX-develop-red-mmencOutput-probe-real-ffmpeg
Owns: test/renderPictureStream.test.ts, planning/reports/
Must-not-touch: src/main/render.ts unless a real product bug is proven

## Goal
`test/renderPictureStream.test.ts` ("single pass vs picture stream + copy mux") fails on the FFmpeg 9.0.2 build, the only red test left in full `npm test`.

## Findings so far (from FIX-develop-red-mmencOutput-probe-real-ffmpeg)
- Case `whole` (no overlay, no range) passes: 75 frames, video+audio identical.
- Case `overlay+range`: the picture-only encode has 33 frames, expected 54 (graph `[1:v]format=rgba[l];[0:v][l]overlay=8:8:shortest=1[vfull];[vfull]trim=start_frame=10:end_frame=64,setpts=PTS-STARTPTS[v]`, logo input `-loop 1 -i logo.png`, `-r 30 -t 1.800000`).
- Using the production input form (`-loop 1 -framerate 30 -t <len>`, as overlays.ts) did NOT fix it.
- An overlay-only case (no range) reaches 75/75 frames, but its decoded video differs by 3 frames around frame 45 (the scene join) between two encodes of the same graph, and the differing hashes change from run to run: the overlay graph looks non-deterministic on this build (framesync / threading), so "remux == full render" cannot hold frame-exactly with an overlay.

## Checkpoints
1. Find which of overlay, trim, `-t`, `-r` produces 33 frames (run the cases separately: range only, overlay only, both). Done when the cause is named in the report.
2. If the product's overlay path (overlays.ts input form) is affected, fix the product or record it as a defect for the export owner; otherwise fix the test input. Done when `node --import ./test/ts-hooks.mjs --test test/renderPictureStream.test.ts` passes, or the remaining difference is explained and recorded.
3. Never weaken the frame-count or decoded-audio assertions.

## Manager decisions
Whole-case equality stays strict; only overlay-case determinism may be relaxed, and only if the cause is proven to be encoder/filter non-determinism rather than a lost or duplicated frame.
