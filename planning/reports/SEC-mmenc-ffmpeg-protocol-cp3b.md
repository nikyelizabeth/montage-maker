# SEC-mmenc-ffmpeg-protocol-cp3b

Agent: Claude
Result: done

## What / why
Finish the switch of FFmpeg/ffprobe inputs from the loopback HTTP stream to the `mmenc:` protocol (key on an inherited pipe, kill on lock), so HTTP is only a fallback.

## Commits
- 075a47d34 cp1: `runCapture`/ffprobe via mmenc (positional protected file becomes `-i`; ffprobe capability probe reads a tiny WAV).
- f7a617076 cp2: `library/analyse.ts`, `library/embedder.ts`, `sealedOutput.ts`, `probeMedia` (non-WebP) converted.
- final commit: cp3 end-to-end test, cp4 listener fix, docs, MAP.

## Checkpoints
1. ffprobe: `test/mmencInput.test.ts` "ffprobe probes a protected item through mmenc:..." passes (stream registry never asked, `mmencLiveCount()` 0 after). mmencInput 6/6.
2. Every `localArgs` caller is now opted in (ffmpeg.ts x3, analyse x2, embedder, sealedOutput). render.ts, mix.ts, proxies.ts, projectPreviews.ts, extract.ts, stillFrame.ts, split.ts, covers.ts have no `spawn` of their own (they use `runFfmpeg*`/`runCapture`). Intentional non-users: `benchmark.ts`, `hardware.ts`, `j2kDecode.ts` (no protected input). Remaining HTTP users: animated WebP, unpatched binary, `MM_MMENC=0`, >16 inputs, header-read failure. `test/ffmpegProtocolWhitelist.test.ts` site list updated.
3. `test/mmencAccess.test.ts` (new, 1 test pass): real keyring domain + real LibraryStore + encrypted item through `access.ts`; `runFfmpegBuffer` output equals plain decode, `streams.active` 0; a lock mid-job via `closeReaders` kills the child within 6 s, the job fails, no lease/stream left; a run after lock is refused; no plain marker bytes under the test folders or `%TEMP%\montage-maker-work`. The test points a temp cwd's `vendor\ffmpeg` at `vendor\ffmpeg-public-safe` because `vendor\ffmpeg\ffmpeg.exe` in this worktree has no working `mmenc:` (functional probe false); it skips if neither works.
4. MaxListenersExceededWarning fixed in `protectedStreams.ts` (drain/close listeners removed on first fire); protectedStreams 6/6. SECURITY.md and HANDOFF updated.

## Checks
- `npm run typecheck`: clean.
- Full `npm test`: 5103 tests, 5093 pass, 2 fail, 8 skipped on the first run. Failures: (a) `ffmpegProtocolWhitelist` site list (mine, fixed, now 5/5); (b) `rtEngine` multicore/perf timing under 8-way parallel load, passes alone (43 s, 1/1): known load flake, not touched by this change.
- `npm run build`: ok. `npm run docs:map` regenerated MAP.md (check had been stale).

## Not done / follow-ups
- Vault-backend variant of the access test and moving key derivation into mm-vault: belongs to the queued vault chain (3700s3fa/s3g/s3h), no new file.
- `vendor\ffmpeg\ffmpeg.exe` in this worktree lacks `mmenc:`; the dev build therefore uses the HTTP fallback until FFmpeg is rebuilt with the patch (`npm run build:ffmpeg`). Manager/owner item.
- Untracked scratch tests (`test/j2kProbe.scratch.test.ts`, `test/tmpMeasureFrameDrift.test.ts`) were present before this task and were not committed.
