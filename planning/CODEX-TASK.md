## STATE (updated 2026-11-14 by claude)
Last commit: see git log (SEC-scratch-intermediates-rest cp1 commit)
Done: cp1 (measured: sequential sealed WebM has no duration, so alpha-motion previews and seek-back user outputs stay documented exceptions; test/mmencOutput.test.ts 8/8, SECURITY.md updated). cp2-cp3 moved to queue/3706e-SEC-scratch-intermediates-sequential-formats.md.
Next action: none for this task; run 3706e.
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Overlap-ok: yes (manager 2026-11-14)
Model: sonnet
Id: SEC-scratch-intermediates-rest
Release: 1.6.12 (manager 2026-11-14: moved from 1.6.11; design approved in planning/approvals/SEC-key-vault-process-cp1-APPROVED.md)
Lane: A
Overlap-ok: yes
Size: large
Depends: 3600s3h
Owns: src/main/render.ts, src/main/privateRender.ts, src/main/jobs.ts (privateJobDir use only), src/main/estimate.ts (privateJobDir use only), src/main/extract.ts (outputStaging use only), src/main/library/access.ts, src/main/library/outputs.ts, src/main/animatedWebp.ts, src/main/proxies.ts (alpha-motion only), src/main/sealedOutput.ts, src/main/scratch.ts, tests, docs/SECURITY.md
Must-not-touch: MMENC2 format, key handling rules
Design: planning/design/NO-PLAINTEXT-ON-DISK.md 3.3

Goal: remainder of SEC-scratch-intermediates (cp1 done: protected video/audio previews are sealed through the pipe). Remaining plaintext: alpha-motion WebM previews (`proxies.ts`, `stagingTemp`), seek-only outputs in `outputStaging` (AVI, GIF, streamed WAV, classic MP4/MOV), export intermediates in `privateJobDir`, animated WebP.

Manager decisions (already made):
- A piped WebM probes with no duration (measured, test/sealedOutput.test.ts history), so alpha previews and any other seek-required file need the `mmenc:` FFmpeg protocol (3600s3h) or stay an exception listed in SECURITY.md. Never fall back to a plain temp file silently.
- Export intermediates the next FFmpeg stage reads: seek-free MKV/TS through `runFfmpegSealed` into scratch (`scratchWriter`), read back through a second `ProtectedStreamRegistry` over `openScratch` (revoked in `destroyScratch`); `render.ts` is in Owns for this, route through `sealedRouting`-style helper.
- Scratch stays session-wide.

Checkpoints
1. Alpha-motion previews and seek-only `outputStaging` formats through `mmenc:` output (or documented exception). Done when: marker scan test for convert/split of those formats; SECURITY.md updated.
2. `privateJobDir` intermediates (jobs.ts, estimate.ts, render.ts, privateRender.ts) on scratch; preview/export parity test green. Done when: marker scan test for export; in-app export check.
3. Animated WebP on scratch; remove `stagingTemp`/`outputStaging`/`privateJobDir` plaintext code when no caller remains (or keep behind `MM_PROTECTED_STREAMS=0` with a test). Done when: grep shows no plaintext callers; SECURITY.md item 2 lists no exception.




## Manager 2026-11-14 16:48
SEC-key-vault-process core landed (handles, lease, vault skeleton + pipe, WER dump exclusion). Run after 3700s3f2 key-vault-wiring; check what the vault already covers and do only the remainder.




## Manager 2026-11-14 18:32
Held until 3706c SEC-mmenc-write-sequential is done (sequential-only mmenc: writes; see that task for the muxer settings). Then re-queue as 3706d.

## Manager 2026-11-14 21:47
mmenc: sequential write is built (owner rebuild 21:37). Use ONLY sequential-safe muxer settings (see SEC-mmenc-write-sequential decision: fragmented MP4, Matroska without cue rewrite, no AVI/GIF back-seek). Run after 3700a1 verify.
