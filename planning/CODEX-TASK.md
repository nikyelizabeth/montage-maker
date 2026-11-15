## STATE (updated 2026-11-15 by Claude)
Last commit: (this commit) SEC-scratch-intermediates-sealed-segments-cp3 cp1 lane files sealed
Done: cp1 (lane_* of protected exports are sealed scratch via segmentContainer.sealedConcatCopy; lanes >500 segments or non-.mov/.mp4 stay plain, to be listed in SECURITY.md at cp3; parity test/laneSealed.test.ts 3/3; harness check for no lane_* plain file not yet run)
Next action: cp2 — seal segment files (s-*.mov, cache) and scene composites, then run planning/app/checks/sec-sealed-j2k-intermediate.mjs.
Failing: none
Files in progress (uncommitted): none

Status: ready
Model: sonnet
Id: SEC-scratch-intermediates-sealed-segments-cp3
Release: 1.6.12
Lane: A
Overlap-ok: yes
Size: large
Depends: SEC-scratch-intermediates-sealed-audio-lossy-segments cp2 (see git log, commit 61464d4a2)
Owns: src/main/render.ts, src/main/ffmpeg.ts, src/main/scratch.ts, src/main/mmencOutput.ts, src/main/segmentContainer.ts, tests, docs/SECURITY.md
Must-not-touch: MMENC2 format, key handling rules, export defaults and output formats a user chose
Design: planning/design/NO-PLAINTEXT-ON-DISK.md 3.3

Goal: seal the segment, lane and scene-composite files of protected exports (the remaining plain files in the private job folder). The lossy audio mix is done (61464d4a2).

Manager decisions (already made by the agent):
- One container at a time, sealed fragmented MOV/NUT with one `-i mmenc:` per entry (fragmented FFV1 MOV is proven frame-exact, segmentContainer 4/4); a frame-exact parity test each before the next.
- AAC in Matroska stays a documented exception (SECURITY.md); do not re-open it.
- Per-run values, not module state, for anything the compose commands need.

Checkpoints
1. Lane files (`lane_<scene>_<panel>`, concatCopy in laneFilesFor) sealed. Done when: parity test (decoded frames equal) and the harness check shows no lane_* plain file.
2. Segment files (s-*.mov) and scene composites sealed. Done when: `planning/app/checks/sec-sealed-j2k-intermediate.mjs` sees no plain file in staging; lock mid-run leaves nothing.
3. SECURITY.md lists only exceptions that could not be proven equal; full npm test + build once.
