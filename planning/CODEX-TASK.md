## STATE (updated 2026-11-14 by Claude)
Last commit: 73e72fd3d SEC-scratch-intermediates-sequential-design cp1 (cp2 commit follows)
Done: cp1 (fragmented FFV1 .mov frame-exact, segmentContainer 4/4), cp2 (scratchFfmpegWrite/Read, scratchFfmpeg.test.ts, 13/13 with neighbours)
Next action: queue/3706g cp1: j2k intermediate on sealed scratch (senior-engineer consult first).
Failing: none
Files in progress (uncommitted): none

Status: done
Model: sonnet
Id: SEC-scratch-intermediates-sequential-design
Release: 1.6.12
Lane: A
Overlap-ok: yes
Size: large
Depends: SEC-scratch-intermediates-sequential (cp1 table in planning/reports/SEC-scratch-intermediates-sequential.md)
Owns: src/main/render.ts, src/main/privateRender.ts, src/main/mmencOutput.ts, src/main/scratch.ts, src/main/jpeg2000Export.ts, src/main/animatedWebp.ts, tests, docs/SECURITY.md
Must-not-touch: MMENC2 format, key handling rules, export defaults and output formats a user chose
Design: planning/design/NO-PLAINTEXT-ON-DISK.md 3.3

Goal: seal the export intermediates that only the next FFmpeg stage reads, smallest first, with measurement before any container change.

Manager decisions (already made):
- Order: (1) JPEG 2000 `j2k-intermediate` (single reader, FFV1 fits NUT/MKV), (2) per-track WAV (PCM in NUT), (3) segments/composites only if measured frame-exact.
- A consult of `senior-engineer` once for the reader design (registry lease per file, `mmenc:` inputs in concat lists, `-protocol_whitelist`) before code.
- Animated WebP and alpha previews stay documented exceptions unless a duration is shown to survive (sequential WebM/MOV had none).
- Never change a user's chosen output format. Public-safe FFV1 `.mov` segments keep the 1/90000 timescale.

Checkpoints
1. Measure: fragmented MOV/MP4 (`frag_keyframe+empty_moov`) for segments: concat + overlay frame counts equal to today's (extend `segmentContainer.test.ts`). Done when: test output quoted; result decides (3).
2. Reader side: helper that gives a sealed scratch file as an `mmenc:` input for one FFmpeg run (lease released after). Done when: unit test with the real FFmpeg round trip.
3. JPEG 2000 intermediate and per-track WAV on sealed scratch. Done when: marker scan test for an export reading protected content, preview/export parity test green, one in-app export check, SECURITY.md updated.
4. Segments/composites per cp1 result, or documented exception. Done when: grep shows the remaining `privateJobDir` callers equal the SECURITY.md exceptions.
