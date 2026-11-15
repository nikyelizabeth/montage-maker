## STATE (updated 2026-11-14 by Claude, sixth session: sequential-only write written per manager 21:12; needs owner rebuild to compile/test)
Last commit: see git log (3600s3h2 sequential mmenc write, Claude)
Done: cp1 code (mmencproto.c write side, UNBUILT), cp2 TS helper src/main/mmencOutput.ts + test/mmencOutput.test.ts (3 pass, 3 skipped without rebuilt ffmpeg), SECURITY.md note
Next action: owner runs `npm run build:ffmpeg` (~15 min); then `node --import ./test/ts-hooks.mjs --test test/mmencOutput.test.ts` must pass all 6 and ffmpeg:audit public-safe must pass; follow-up queue/3600s3h3 covers it.
Failing: none known (C not compiled yet; compile errors possible)
Files in progress (uncommitted): none
Design finding for cp1 (do not repeat the manager-decision as written): "seek backward rewrites the affected chunk (read-modify-seal)" would reuse an AES-GCM key+nonce (nonce = prefix|index|last) with different plaintext, which breaks GCM confidentiality/authenticity. MMENC2 must not change, so: during writing keep chunks in a scratch sealed with a process-only random key and a unique per-write counter nonce (slot = nonce|ct|tag, rewritable, also serves read-back for faststart/AVIO_FLAG_READ_WRITE); at close re-seal each chunk exactly once into the final MMENC2 file (last flag only on the final, possibly empty, chunk; header from a random file id + nonce prefix + domain id option) and delete the scratch. Needs a new write option for the domain id and fsync/rename-on-success, fail closed.

Status: done
Overlap-ok: yes (manager 2026-11-14)
Model: opus
Id: 3600s3h2
Release: 1.6.12
Lane: A
Size: large
Depends: none (mmenc: read protocol cp1-cp3b is on develop, 85be7b1cf)
Owns: scripts/ffmpeg/patches/mmencproto.c, scripts/ffmpeg/msys2-build.sh, src/main/ffmpegMmenc*.ts (or wherever cp3 put the mmenc: helpers), src/main/sealedOutput.ts, tests, docs/SECURITY.md, docs/CODEC-LICENSING.md
Must-not-touch: MMENC2 format, key handling rules
Design: planning/design/NO-PLAINTEXT-ON-DISK.md 3.3

Goal: the `mmenc:` FFmpeg protocol is read-only today (`mmenc_open` returns EROFS on AVIO_FLAG_WRITE, scripts/ffmpeg/patches/mmencproto.c:307). SEC-scratch-intermediates-rest (alpha WebM previews, AVI/GIF/WAV/classic MP4 outputs) needs a seekable sealed OUTPUT so FFmpeg can write a seek-required file without a plaintext temp file.

Manager decisions (made by the agent that found the gap, 2026-11-14):
- Reuse MMENC2 chunk format and the inherited-fd key rules unchanged; the writer buffers one chunk, seals, writes to the inner file; seek backward rewrites the affected chunk (read-modify-seal) and the final size/footer is written on close.
- Fail closed: any error removes nothing silently and reports; never fall back to a plain file.
- Same LGPL-2.1+ patch file, same source-archive shipping; update CODEC-LICENSING if wording changes.

Checkpoints
1. Write support in mmencproto.c (sequential + backward seek for moov/Cues/header patch-ups), build via msys2-build.sh. Done when: test writes MP4 (faststart), WebM (alpha), AVI and GIF through `mmenc:` output, opens them back through the read protocol, and a byte scan of the output file finds no plaintext marker; ffmpeg:audit public-safe still PASS.
2. TS helper `runFfmpegSealedSeekable` (key on inherited fd, kill on lock) beside the cp3 input helper. Done when: unit test with a real ffmpeg, typecheck clean.
3. SECURITY.md/HANDOFF updated; then SEC-scratch-intermediates-rest becomes runnable.


## Manager decision 2026-11-14 18:30 (security gate)
The design finding is correct: rewriting a sealed chunk would reuse an AES-GCM key+nonce. FORBIDDEN. Decision: mmenc: write support is SEQUENTIAL ONLY (append chunks, never rewrite). Callers must use muxer settings that never seek back: MP4/MOV -movflags frag_keyframe+empty_moov+default_base_moof (no faststart; fragmented is fine for scratch), WebM/Matroska -live 1 / no cue rewrite (or -cues_to_front 0 with reserve_index_space 0), and for AVI/GIF intermediates use a sequential format instead (e.g. NUT or Matroska) when the output is scratch. A write attempt that seeks backward must fail closed (EIO), never fall back to plaintext. MMENC2 format unchanged.
Build: this needs an FFmpeg rebuild, so it runs right AFTER 3706b MAINT-ffmpeg-9.0.2-rebuild and uses the same build path (npm run build:ffmpeg / scripts/ffmpeg/build.mjs). If the rebuild cannot run inside an agent session (tool timeout), report exactly which command must run and how long, and the manager will schedule it.

## Manager 2026-11-14 20:13
BLOCKED on a manual FFmpeg rebuild (npm run build:ffmpeg exceeds the agent Bash cap). Stop now; do not retry. The manager re-queues this after the rebuild.


## Manager 2026-11-14 21:12
FFmpeg 9.0.2 now built by the owner. Implement the sequential-only mmenc: write support in scripts/ffmpeg/patches/mmencproto.c + the TS helper + tests that do not need the new binary; then STOP and report exactly that an owner rebuild (npm run build:ffmpeg, ~15 min) is needed to test it. Do not loop on the build.
