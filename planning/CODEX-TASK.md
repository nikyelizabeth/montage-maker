## STATE (updated 2026-11-20 by Claude)
Last commit: 3e2d93041 (this closing commit follows)
Done: cp1 lossy mix (61464d4a2), cp2 segments/lanes (cf6af1013, cp3b) already on develop; stale re-promotion closed
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

Status: done
Model: sonnet
Id: SEC-scratch-intermediates-sealed-audio-segments
Release: 1.6.12
Lane: A
Overlap-ok: yes
Size: large
Depends: SEC-scratch-intermediates-sealed-segments cp1 (commit 5e89992c4)
Owns: src/main/render.ts, src/main/ffmpeg.ts, src/main/scratch.ts, src/main/mmencOutput.ts, src/main/mix.ts, src/main/renderAudio.ts, tests, docs/SECURITY.md
Must-not-touch: MMENC2 format, key handling rules, export defaults and output formats a user chose
Design: planning/design/NO-PLAINTEXT-ON-DISK.md 3.3

Goal: remaining checkpoints of SEC-scratch-intermediates-sealed-segments (cp1, the arrangement mixer, is done).

Manager decisions (already made by the agent):
- cp2 difficulty found: `audioFile` is passed as a plain `-i` to about ten ffmpeg invocations in `runRender` (render.ts: composeArgs, sharedComposeArgs, the copy/mux runs at ~2254, 2400, 2553, 2575, 2612) and `runFfmpeg` cannot carry key pipes for inputs. Plan: add one input-lease-aware run wrapper (like `scratchRouting.run`, which already intercepts by file name) that rewrites `-i <audioFile>` into the `mmenc:` input group from `scratchFfmpegRead`/`scratchFfmpegTransform` and passes `inputLeases`; write `audioFile` as sealed NUT (pcm, or the encoded stream in a sealed MOV/NUT) instead of `audio.m4a`.
- The encoded audio must stay byte/sample-identical to today's (`-c:a copy` of an encoded AAC needs a container that keeps the packets: sealed fragmented MOV/NUT, not PCM re-encode). Prove with a sample hash; if not provable, keep the documented exception.
- Consult `senior-engineer` once for the wrapper design before implementing (new run path on protected media).

- UPDATE 2026-11-15 (cp2 done for lossless): `localArgs` now resolves any scratch file named as `-i` to an `mmenc:` input (`registerScratchInputs`), so no wrapper is needed; PCM/FLAC final mixes are sealed NUT and proven sample-equal (renderAudioSealed.test.ts). AAC/MP3/Opus keep plain `audio.*`: a sequential sealed container loses the encoder-delay edit list (AAC copy had 1920 extra samples). Option for the remainder: seal the PCM mix and encode AAC inside each compose command (replace `-c:a copy` with `audioEncodeArgs(audioQ, MIX_SOURCE)` at each site; needs a hash-parity test against today's copied packets), or a sealed MOV with a `-use_editlist`-style trim proven equal. Keep the exception if neither is proven.

Checkpoints
1. (lossless part DONE) Lossy final mix (AAC/MP3/Opus) sealed. Done when: same decoded samples as today in a protected export, no `audio.*` plain file in the work folder, a lock mid-run leaves nothing; otherwise the exception stays documented.
2. Segments/composites/lanes as sealed fragmented MOV/NUT with one `-i mmenc:` per entry (or a sealed single-file join), one container at a time with a frame-exact parity test. Done when: `planning/app/checks/sec-sealed-j2k-intermediate.mjs` sees no plain file in staging and SECURITY.md lists no remaining render exceptions, or exactly the ones that could not be proven equal.
