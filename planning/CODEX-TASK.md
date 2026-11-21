## STATE (updated 2026-11-21 by Claude)
Last commit: see git log (SEC-scratch-intermediates-rest cp1)
Done: cp1 (GIF sealed via pipe; alpha-motion WebM measured exception documented; WAV/AVI stay on staging fallback, SECURITY.md updated; sealedWiring+sealedOutput+mmencOutput green)
Next action: cp2 - move privateJobDir intermediates (jobs.ts runRender, estimate.ts, render.ts concat lists/lane files/background pieces/scene composites) to scratch; see SECURITY.md lines ~255-260 for the exact exception list.
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
Model: sonnet
Id: SEC-scratch-intermediates-rest
Release: 1.6.11
Lane: A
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
