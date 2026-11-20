## STATE (updated 2026-11-20 by Claude)
Last commit: 30c6d71aa SEC-scratch-intermediates-sealed-audio-segments stale re-promotion closed
Done: cp1 (5e89992c4), cp2 (final audio mix, sealed-segments-cp2; lossy 61464d4a2), cp3 (cf6af1013, cp3b) all already shipped
Next action: none; task closed as stale re-promotion
Failing: none
Files in progress (uncommitted): none

Status: done
Model: sonnet
Id: SEC-scratch-intermediates-sealed-segments
Release: 1.6.12
Lane: A
Overlap-ok: yes
Size: large
Depends: SEC-scratch-intermediates-j2k-wav-cp2 (commits ae7a2b336, ffb79361c)
Owns: src/main/render.ts, src/main/renderAudio.ts, src/main/mix.ts, src/main/scratch.ts, src/main/mmencOutput.ts, src/main/privateRender.ts, tests, docs/SECURITY.md
Must-not-touch: MMENC2 format, key handling rules, export defaults and output formats a user chose
Design: planning/design/NO-PLAINTEXT-ON-DISK.md 3.3

Goal: seal the plain files that a protected export still leaves in the restricted private job folder (see docs/SECURITY.md, "Remaining privateJobDir users").

Manager decisions (already made by the agent, see planning/reports/SEC-scratch-intermediates-j2k-wav-cp2.md):
- Done so far: the JPEG 2000 intermediate and the legacy music mix tracks are sealed scratch; `scratchFfmpegTransform` (sealed in, sealed out) exists.
- Order: (1) the arrangement mixer (`src/main/mix.ts`: `mix_*.wav`, `sum_*_*.wav`) with the same NUT + `scratchFfmpegTransform` pattern and a sample-hash parity test; (2) the final audio mix (`audio.m4a`/wav, input of the last encode) read as a sealed input of the compose command (needs the compose run to take `mmenc:` inputs: `runFfmpegSealedSeekable` `inputLeases` already carries key pipes, `runFfmpeg` does not); (3) segments/composites/lane files as sealed fragmented MOV/NUT with a concat reader built from one `-i mmenc:` per entry or a sealed single-file join, one container at a time with a frame-exact parity test.
- A step that cannot be proven frame/sample-equal stays a documented exception in SECURITY.md; never change a user's chosen output format.

Checkpoints
1. Arrangement mixer files sealed. Done when: a test shows the mix samples equal today's for a case with several groups, no `mix_*`/`sum_*` plain files, a lock mid-run leaves nothing.
2. Final audio mix sealed and consumed by the compose run through `mmenc:`. Done when: the same audio hash as today in an export of a protected project, no `audio.*` plain file in the work folder.
3. Segments/composites/lanes. Done when: `planning/app/checks/sec-sealed-j2k-intermediate.mjs` sees no plain file in staging and SECURITY.md lists no remaining render exceptions, or lists exactly the ones that could not be proven equal.
