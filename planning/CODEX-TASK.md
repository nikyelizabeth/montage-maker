Status: done
Model: opus
Agents: claude-opus
Id: FIX-REVIEW-1.6.12-full-ml
Release: 1.6.12
Lane: A
Size: medium
Depends: FIX-1.6.12-rt-graph-reclaim
Owns: src/main/mmencOutput.ts, src/main/storage.ts, src/main/mixerSnapshotTemplateStore.ts, src/main/trackPresetStore.ts, src/main/ddpCdImage.ts, src/main/burnAudioCdIpc.ts, src/main/burnDataDisc.ts, src/main/scratch.ts, src/main/maintHealth.ts, src/shared/commands.ts, src/shared/interchange/paths.ts, native/audio-service/src/SampleStream.h, native/audio-service/src/SampleStreamBroker.h, native/audio-service/src/SamplerSource.h, native/audio-service/src/MidiRetroRing.h, native/audio-service/src/ClapInstance.h, native/audio-service/src/ClapScan.h, native/audio-service/src/MonitorSpeakers.h, native/audio-service/src/RtEngine.h, native/audio-service/src/Main.cpp, matching test/*.test.ts and native/audio-service/test/*, planning/reports/FIX-REVIEW-1.6.12-full-ml.md
Must-not-touch: scripts/ffmpeg (FFmpeg rebuild is owner/manager only), chunked.ts/crypto.ts/keyring.ts formats, runner/release scripts, stable install
Tests: typecheck + targeted test files per checkpoint; affected native test targets; full npm test + test:native once before the last commit
Patent: none known

## STATE (updated 2026-11-17 by claude-opus)
Last commit: (this) final report/log/Status done; cp6 fbdabc747; cp4+cp5 35bb0308f; cp3 ba692023b; cp2 2e71a60b1; cp1 4431d3863
Done: cp1 M1 (authenticateSealedEnd before rename; stub-FFmpeg test); cp2 M2 (convertMixTemplates/convertTrackPresets in encryptAll/decryptAll + on load; protected templates kept sealed in mixtemplates.protected-kept.enc while encryption is off); cp3 M3 (writeCdImage refuses existing .bin/.cue/.pq.txt/.md5/.part, wx; refuse chosen over unique name); cp4 M4 (pool creation catches bad_alloc/system_error -> "not enough memory for the stream budget"; native max 4 GiB) + cp5 L2 L3 L4 L5 L6 L8 native (L7: TS already refuses, no change); cp6 L1 L9(comment, confirmed restricted job folder) L10(physically blank) L11 L12
cp7 full npm test 5766/5756/0 fail/10 skip, test:native 128/126/0/2; report planning/reports/FIX-REVIEW-1.6.12-full-ml.md
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none

# 3716a4 FIX: REVIEW-1.6.12-full medium + low findings (combined)
Source: planning/reports/REVIEW-1.6.12-full.md (finding ids M1-M4, L1-L12 with file:line evidence there).

## Checkpoints (one commit each where practical; done when = code + test passing)
1. **M1 sealed output false success**: in `runFfmpegSealedSeekable`, before `rename(part, dst)`, authenticate the `.part` file
   (at minimum open it with the MMENC2 reader and authenticate the final, last-flagged chunk; preferably the whole file if it is
   cheap enough) and fail closed (remove `.part`, throw) otherwise. Fix the header comment to match. Test with a stub FFmpeg
   (the existing `bin` seam) that writes a truncated file and exits 0. Note the C fix (`mmenc_close` returns EIO when `wfailed`)
   in the report for the next owner-run FFmpeg rebuild; do not rebuild FFmpeg.
2. **M2 template/preset stores and encryption toggle**: convert `mixtemplates` and `trackpresets` in `encryptAll`/`decryptAll`
   (or convert the other-format file on load instead of reporting `damaged`). Already-"damaged" asides from this bug: offer no
   UI now, but make sure a load of a valid other-format store recovers it. Never delete user templates. Tests: encrypt on ->
   templates still listed; encrypt off -> still listed; no plaintext copy left while encrypted.
3. **M3 CD image overwrite**: `writeCdImage` refuses (clear error) when any target `.bin/.cue/.pq.txt/.md5` exists (or picks
   a unique base name; choose the safer one and record it); final files opened with `wx`. Test.
4. **M4 stream pool allocation**: catch allocation failure when creating `BlockPool` (control thread) and return an error
   reply ("not enough memory for the stream budget") instead of terminating; consider capping the parser at 4 GiB (UI max).
   Native test.
5. **Low natives (L2-L8)**: MidiRetroRing in-progress slot stops the read (L2); cap the prefetch span (L3); CLAP null checks +
   `FreeLibrary` on early failure + the same DLL search flags in scan and host (L4, L5); sanitise the monitor-speaker crossover
   input (L6); refuse latency-changing params as automation/follower targets if not already refused on the TS side (check
   first) (L7); range-check `setSampleRate` (L8). Tests in the matching native targets.
6. **Low TS (L1, L9-L12)**: remove "Pro Tools" from the commands.ts tooltips (neutral wording) (L1); confirm or move the
   plain `graph-*.txt` (L9); data-disc burn requires physically blank media or an explicit rewritable confirmation (choose the
   safer form; no erase) (L10); `pathUnderRoot` normalises `..` (L11); maintHealth containment strict (L12). Note the
   `MM_IMAPI2_TESTS` vs `MM_REAL_DISC_TESTS` naming in the report (no rename needed).
7. Full npm test + test:native once; report; CODEX-LOG line; Status done.

## Manager decisions
- Safest in-scope choice wherever there is a choice (refuse rather than overwrite; keep data; fail closed).
- If time runs out: checkpoints 1-3 first (user data); write the rest as one follow-up (prefix 3716a4b) instead of stopping.
