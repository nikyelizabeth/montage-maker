## STATE (updated 2026-11-14 by Claude)
Last commit: 898e99e09 SEC-scratch-intermediates-j2k-wav cp1b
Done: cp1 code + tests (ce0acdc4f, 898e99e09); report planning/reports/SEC-scratch-intermediates-j2k-wav.md; follow-up planning/queue/3706h-SEC-scratch-intermediates-j2k-wav-cp2.md holds in-app check, cp2, cp3
Next action: none in this file: the task closes as partial and the runner promotes 3706h
Failing: none
Files in progress (uncommitted): test/j2kProbe.scratch.test.ts, test/tmpMeasureFrameDrift.test.ts (pre-existing untracked, not mine, not committed); planning/ dirty files pre-existing

Status: done
Model: sonnet
Id: SEC-scratch-intermediates-j2k-wav
Release: 1.6.12
Lane: A
Overlap-ok: yes
Size: large
Depends: SEC-scratch-intermediates-sequential-design (cp1 measurement + cp2 helpers `scratchFfmpegWrite` / `scratchFfmpegRead` in src/main/scratch.ts)
Owns: src/main/render.ts, src/main/privateRender.ts, src/main/scratch.ts, src/main/jpeg2000Export.ts, tests, docs/SECURITY.md
Must-not-touch: MMENC2 format, key handling rules, export defaults and output formats a user chose
Design: planning/design/NO-PLAINTEXT-ON-DISK.md 3.3

Goal: use the sealed scratch helpers for the first real intermediates.

Manager decisions (already made):
- Fragmented FFV1 `.mov` (`frag_keyframe+empty_moov`) measured frame-exact for concat copy + overlay (segmentContainer.test.ts), so segments/composites ARE candidates after (1) and (2).
- Order: (1) JPEG 2000 `j2k-intermediate` (render.ts ~1718, single reader jpeg2000Export; FFV1 in NUT/MKV), (2) per-track `track_i.wav` (PCM in NUT, render.ts ~547), (3) segments/composites only with a parity test, one container at a time.
- One `senior-engineer` consult before (1) on the reader design (the writer/reader helpers exist: `scratchFfmpegWrite`, `scratchFfmpegRead`; concat lists with `mmenc:` inputs still need `-protocol_whitelist` + per-file key pipes, which `scratchFfmpegRead` already does for `-i` inputs only).
- Animated WebP and alpha previews stay documented exceptions.
- Never change a user's chosen output format. Public-safe FFV1 `.mov` segments keep the 1/90000 timescale.

Checkpoints
1. JPEG 2000 intermediate on sealed scratch. Done when: marker-scan test for an export reading protected content, preview/export parity test green, one in-app export check, SECURITY.md updated.
2. Per-track WAV on sealed scratch. Done when: same tests, samples equal (framemd5 / sample hash) to today.
3. Segments/composites (fragmented MOV or MP4) with concat-list reader, or documented exception. Done when: grep shows the remaining `privateJobDir` callers equal the SECURITY.md exceptions.
