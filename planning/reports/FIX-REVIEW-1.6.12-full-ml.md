# FIX-REVIEW-1.6.12-full-ml (3716a4): REVIEW-1.6.12-full medium + low findings
Agent: claude-opus
Result: done

Source: planning/reports/REVIEW-1.6.12-full.md (M1-M4, L1-L12). All 16 findings are handled: 15 with a code change and a
test, and L7 checked and found already refused on the TS side (no change needed).

## What changed and why
| # | Change | Files | Test |
|---|--------|-------|------|
| M1 | `runFfmpegSealedSeekable` now authenticates the `.part` file before the rename: the header must equal the one we issued, the size must be a valid chunk layout, and the final chunk must open with the "last" nonce flag (`authenticateSealedEnd`). Because every nonce carries the chunk index and the last flag, this proves the file was not cut short. Otherwise it fails closed: `.part` removed, error "The protected output was not written completely". I chose the final-chunk check over a full-file pass: it catches the truncation this bug produces at a fixed cost, while a full decrypt of a multi-GB export would roughly double the I/O. Earlier chunks are written once, in order, and are authenticated on every read. Header comment corrected. New test seam `binArgs` (arguments placed before FFmpeg's). | src/main/mmencOutput.ts | test/mmencOutput.test.ts: stub FFmpeg (node script via `bin`/`binArgs`, reads the key from the fd pipe) exits 0 with the last chunk missing -> rejected, nothing left; the same stub with a complete file -> kept and decrypts. The real-FFmpeg mp4/webm/mkv/alpha tests still pass. |
| M2 | `convertMixTemplates` / `convertTrackPresets` turn a store's encryption on or off with copy-over-delete. A source that is unreadable or invalid is left where it is; an existing target is merged (target wins on equal ids). They are called from `encryptAll` / `decryptAll` (not added to APP_FILES, so "remove app data" still keeps user templates), and from `load*` when only the other-format file exists. That recovers stores already left behind by the bug: they are no longer reported `damaged`, and the next save no longer sets them aside. **Decision:** turning encryption off never writes a protected template in the clear. Protected templates stay sealed in `mixtemplates.protected-kept.enc` (a name that save/load never touch) and are merged back when encryption is turned on again. | src/main/mixerSnapshotTemplateStore.ts, src/main/trackPresetStore.ts, src/main/storage.ts | mixerSnapshotTemplates.test.ts: on -> only `.enc`, no plaintext name, list intact; off -> plain store without the protected one, the kept file sealed (no plaintext), list intact; save while off, then on again -> all three back. A plain store under an encrypted profile -> `ok`, sealed, kept on the next save. trackPresetStore.test.ts: on/off round trip plus recovery on load. |
| M3 | `writeCdImage` refuses (issue code `exists`) when any of `<base>.bin/.cue/.pq.txt/.md5` or the `.bin.part` exists. The `.part` and the final cue/pq/md5 files are opened with `wx`. `.bin` is re-checked before its rename, because rename silently replaces a file on Windows. **Decision:** refuse rather than pick a unique name. That keeps the CUE FILE line and the MD5 list matching the name the user chose; the user picks another name or folder. The burn IPC already returns `issues` to the window. | src/main/ddpCdImage.ts | ddpCdImage.test.ts: a second image with the same name is refused and the first stays byte for byte; a leftover `.md5` alone also refuses. |
| M4 | `StreamBroker::sampleFor` creates the pool inside try/catch (`bad_alloc`, or `system_error` when the reader thread cannot start) and returns the error "not enough memory for the stream budget" instead of terminating the service. Pool creation goes through the replaceable `makePool` (test seam). Native `kMaxBudgetBytes` capped at 4 GiB (the largest UI choice). | native/audio-service/src/SampleStreamBroker.h | sample_stream_test.cpp: a throwing factory gives an error reply with no pool, and a retry succeeds; 4 GiB + 1 is refused. |
| L2 | `RetroRing::read` stops at a slot that packet `pos`'s writer has claimed but not yet published (`seq == 2*pos+1`, so `resume = pos`), so the next read returns that packet. A slot left behind by a dropped writer is still skipped, so reads never stall. | native/audio-service/src/MidiRetroRing.h | midi_test.cpp (`RetroRingTestAccess` friend models a writer mid-copy). |
| L3 | `StreamedSample::prefetch` marks at most `kMaxPrefetchBlocks` (64) blocks per call: bounded audio-thread work at any pitch ratio. | native/audio-service/src/SampleStream.h | sample_stream_test.cpp: a span of farLen*25000 reads exactly 64 blocks. |
| L4 | CLAP: `create()` refuses a plugin missing init/destroy/activate/deactivate/start_processing/stop_processing/process, so later calls are safe. A gui extension without create/destroy/is_api_supported counts as no editor. | native/audio-service/src/ClapInstance.h | clapHostNative.test.ts (full CLAP host suite) passes. |
| L5 | One set of DLL search flags, `kClapLoadFlags` (`SEARCH_DEFAULT_DIRS \| DLL_LOAD_DIR`, the stricter of the two), is shared by the scanner and the host. `FreeLibrary` is called on every early failure in `create()` (and in the scanner), and `release()` drops the `LoadLibrary` reference of a failed create. The destructor still does not unload the DLL, on purpose: plugin threads may outlive `deinit`. | ClapScan.h, ClapInstance.h | clapScanNative.test.ts (direct / sandboxed / Trusted scans, quarantine) and clapHostNative pass. |
| L6 | The speaker stage turns non-finite input into silence before the double-precision crossover. | native/audio-service/src/MonitorSpeakers.h | monitor_mix_test.cpp: NaN/Inf input -> all outputs finite and the stage still passes 1 kHz afterwards. |
| L7 | Checked: the TS model already refuses latency-changing parameters. Automation lanes go through `paramAutomatable`, and every look-ahead, oversampling and peak-mode parameter is a step choice without `automatable: true`. Followers go through `followerCanTarget` (`insertLaneState` + no steps). The native checks have no insert-type context. No change. | (none) | (none) |
| L8 | `Engine::setSampleRate` accepts only 8 kHz to 768 kHz (finite); otherwise it returns false and keeps the old rate. | native/audio-service/src/RtEngine.h | rt_test.cpp: 44.1 kHz accepted; 10, 0, -48000, 1e7 and NaN refused, rate kept. |
| L1 | "Pro Tools" removed from the `music.viewEdit` / `music.toggleEditMix` tooltips (neutral wording). | src/shared/commands.ts | commands.test.ts |
| L9 | Confirmed: `work` is the export's job folder. `renderDirs` puts it under the restricted private folder whenever the export reads protected content (privateRender.ts), and the graph file is deleted in `finally`. The reasoning is now a code comment; there is no behaviour change. | src/main/scratch.ts | (none) |
| L10 | Data-disc burn and the drive list now need `MediaPhysicallyBlank`, the same check as the audio CD. **Decision:** require physically blank media rather than add a rewritable confirmation, because it is safer and needs no new UI. A used DVD+RW/BD-RE must be erased elsewhere; the burner still never erases. | src/main/burnDataDisc.ts | burnDataDisc.test.ts: the script uses the physical check and has no heuristic check left. |
| L11 | `pathUnderRoot` resolves `.` and `..` (no file system access) before comparing; a `..` that climbs above the start of the path never matches. | src/shared/interchange/paths.ts | interchange.test.ts: 9 cases, incl. `C:\media\..\secret`, a sibling prefix, UNC, and `resolveMediaRef` with mediaRoot. |
| L12 | `removeOwnTempEntry` accepts only paths strictly inside the temp root. | src/main/maintHealth.ts | maintenanceCentre.test.ts: an allowlisted entry is removed, others are kept, and the root and `..` are refused. |

## Notes for the owner / next steps
- **FFmpeg C fix for the next owner/manager rebuild (not done here):** in scripts/ffmpeg/patches/mmencproto.c, `mmenc_close`
  should `return AVERROR(EIO)` when `wfailed` is set (currently it skips the final chunk and returns 0). The TS check above
  already fails closed without it.
- `MM_IMAPI2_TESTS` (real IMAPI2 tests) vs the rule's `MM_REAL_DISC_TESTS`: the names differ, which is harmless. Both are
  opt-in and neither burns a disc. I did not rename them.
- src/shared/audioProtocol.ts `STREAM_MAX_BUDGET_BYTES` (and samplerStream.ts's clamp) still say 8 GiB. That file is outside
  this task's Owns. The UI offers at most 4 GiB, and the native side now refuses anything larger with an error reply (no
  crash). Worth aligning the TS mirror to 4 GiB in a later TS task.
- src/renderer/src/components/music/musicViewMode.ts has code comments (not UI text) that mention the brand. They are
  outside Owns and harmless.
- Automation: no ids added to docs/automation/exposed-commands.json.

## Commits
- 4431d3863 cp1 M1
- 2e71a60b1 cp2 M2
- ba692023b cp3 M3
- 35bb0308f cp4+cp5 M4 + L2-L6, L8. One commit, because sample_stream_test.cpp holds both and only whole files can be staged here.
- fbdabc747 cp6 L1, L9-L12
- (final) report, log, Status done

## Tests (real output)
- Per checkpoint: `npm run typecheck` clean (cp1, cp2, cp3, cp6), plus the targeted files: mmencOutput 10/10;
  mixerSnapshotTemplates 9/9; trackPresetStore 8/8; snapshots+setup+rollingBackup 29/29; ddpCdImage+burnAudioCd 15 pass,
  1 skipped (opt-in IMAPI2); maintenanceCentre+interchange+burnDataDisc+scratch 48 pass, 1 skipped (opt-in); commands 29/29.
- Native: `npm run build:native` built every target. sampleStreamNative, midiQueue, monitorMix and clapHostNative: 4/4 pass
  ("ALL PASSED" from mm-clap-host-test). clapScanNative 3/3. rtEngine (full mm-rt-test): pass.
  The first rtEngine run failed with `3221225725 !== 0` (0xC00000FD, a stack overflow). Cause: my new test put `Engine` on
  the stack. I moved it to the heap, rebuilt, and the run passed.
- Full `npm test` (once): tests 5766, pass 5756, fail 0, cancelled 0, skipped 10.
- `npm run test:native` (once, native changed): tests 128, pass 126, fail 0, skipped 2.
- `npm run build` not run: no renderer/UI code changed (only tooltip strings in src/shared/commands.ts, which typecheck and
  the full suite cover).

## UI self-review
No UI layout changed. User-visible text changes: two neutral tooltips (L1), a CD-image "already has an image named" issue
(M3), and a not-blank message for data discs (L10). No screenshots were needed.

Manager: delete — none.

## Re-promotion check (2026-11-20, Agent: claude-opus)
The runner promoted this task again after it was done. `git merge-base --is-ancestor ce75f4dc1 HEAD` exit 0 (cp1-cp7 on HEAD).
Re-ran mmencOutput, mixerSnapshotTemplates, trackPresetStore, ddpCdImage, burnDataDisc, interchange, maintenanceCentre and
commands: tests 114, pass 113, fail 0, skipped 1 (opt-in IMAPI2). Native targets not re-run (no native change since). No code change.
