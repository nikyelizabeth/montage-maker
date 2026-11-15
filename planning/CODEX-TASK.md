## STATE (updated 2026-11-14 by Claude)
Last commit: ae7a2b336 cp1 in-app check (cp2 commit follows)
Done: cp1 in-app check (planning/app/checks/sec-sealed-j2k-intermediate.mjs, 8/8; needs a fresh `npm run build` first); cp2 sealed per-track PCM + joined sequence (src/main/renderAudio.ts, scratchFfmpegTransform, test/renderAudioSealed.test.ts 2/2, SECURITY.md)
Next action: none; task done (cp3 = documented exceptions in SECURITY.md); follow-up queued as planning/queue/3706hb-SEC-scratch-intermediates-sealed-segments.md
Failing: none
Files in progress (uncommitted): none of mine; test/j2kProbe.scratch.test.ts, test/tmpMeasureFrameDrift.test.ts are pre-existing untracked

Status: done
Model: sonnet
Id: SEC-scratch-intermediates-j2k-wav-cp2
Release: 1.6.12
Lane: A
Overlap-ok: yes
Size: large
Depends: SEC-scratch-intermediates-j2k-wav cp1 (commits ce0acdc4f, 898e99e09)
Owns: src/main/render.ts, src/main/scratch.ts, src/main/mmencOutput.ts, src/main/privateRender.ts, tests, docs/SECURITY.md
Must-not-touch: MMENC2 format, key handling rules, export defaults and output formats a user chose
Design: planning/design/NO-PLAINTEXT-ON-DISK.md 3.3

Goal: finish the sealed-scratch intermediates started in SEC-scratch-intermediates-j2k-wav.

Manager decisions (already made, by the agent, see planning/reports/SEC-scratch-intermediates-j2k-wav.md):
- cp1 landed: a JPEG 2000 master of protected content (`hooks.privateDir` or `readsProtectedContent`) writes its FFV1 intermediate as sealed scratch (`scratchRouting`, `scratchReadable` in src/main/scratch.ts); `runFfmpegSealedSeekable` now resolves protected inputs with `localArgs`.
- Loopback HTTP reader kept for probe/frame count/transcode (token in argv is the documented residual risk, same as Library streams); an `mmenc:` input via `scratchFfmpegRead` stays the stronger form for checkpoint 3.
- The final audio mix (`audio.m4a`/wav in `work`, made by `renderAudio`) is still a plain file in the private work folder; cp2 must say so in SECURITY.md unless it is sealed as well.

Checkpoints
1. In-app check for cp1 (left over): one protected-profile J2K export (adapt planning/app/checks/sec-sealed-adoption-split.mjs: protected Library folder, `window.api.addRenderJob(..., { j2k })`, poll the work/private folder for `j2k-intermediate.mov` and any plain file with an MP4/MOV marker; copy fixtures to a temp folder first; `MM_TEST_WINDOW_MODE=desktop`). Done when: check passes with real output, no plain intermediate seen.
2. Per-track `track_i.wav` (render.ts `renderAudio`, ~547) on sealed scratch for protected exports: PCM in NUT through `scratchFfmpegWrite`; the concat step cannot take `mmenc:` entries in a concat-demuxer list, so use one `-i` per sequence entry with the concat filter (or concatenate the sequence once into one sealed NUT and use `-stream_loop` for repeats), via `scratchFfmpegRead`-style key pipes. Done when: a test shows the final mix samples are equal (framemd5 / sample hash) to today's for a loop-audio case, no `track_*.wav` in the work folder, lock mid-run fails without leftovers.
3. Segments/composites with a concat-list reader, or a documented exception. Done when: grep shows the remaining `privateJobDir` callers equal the SECURITY.md exceptions.
