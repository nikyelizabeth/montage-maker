## STATE (updated 2026-11-13 by Claude)
Last commit: see git log (SEC-encrypted-output-pipe-wiring-render)
Done: cp1 cp2 cp3 cp4
Next action: none (task done; report planning/reports/SEC-encrypted-output-pipe-wiring-render.md)
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: sonnet
Id: SEC-encrypted-output-pipe-wiring-render
Release: 1.6.11
Lane: A
Size: medium
Depends: SEC-encrypted-output-pipe-wiring
Owns: src/main/render.ts, src/main/jobs.ts (protected output only), src/main/split.ts, src/main/library/outputs.ts, src/main/sealedOutput.ts, tests, planning/app/checks (one new check), docs/SECURITY.md (limits section)
Must-not-touch: MMENC2 format
Design: planning/design/NO-PLAINTEXT-ON-DISK.md section 3.2

Goal: finish what SEC-encrypted-output-pipe-wiring left: the export path (render.ts) writes sealed output into a protected folder, and the Library-side adoption and the split path are proven in the real app.

Already done (commit of SEC-encrypted-output-pipe-wiring): `SealedTarget` + `runSealedTo`/`sealBuffer`/`isSealedFile`/`withoutFaststart` (sealedOutput.ts); `convertOne` and `runPiece` write sealed through `ConvertContext.sealed` / the `target` argument; `jobs.ts` builds the target with `sealedFor(job)` (protected domain + staging dir) through `OutputDelivery.sealedTarget`; `library/outputs.ts` `sealedTarget()` + `adoptSealed()` (copy ciphertext to an object, journal, index) used by `deliverOutputs` for files that start with MMENC2. Unit test test/sealedWiring.test.ts (convert paths, lock, cancel).

Checkpoints
1. Prove adoption and split in the real app. Done when: one new app check (`// check:` tag line, copy fixtures to a temp folder, MM_TEST_WINDOW_MODE=desktop, via planning/hw.ps1) converts a video and a picture and splits a video into a protected Library folder, polls the area's staging during the run and finds no plain file, the Library items play (probe through mmlib), and a lock during the job leaves nothing in staging and no half-listed item. split.ts cannot be unit-tested (imports render.ts / Electron), so this check is the only proof for runPiece.
2. render.ts final encode/copy/parts into a protected destination use `runSealedTo`; `validate()` and the chapter pass read the encrypted file through `SealedTarget.readable`, not a decrypted copy. Formats that need a seekable file (AVI, classic MP4, streamed WAV) stay on the restricted staging path with a visible note on the job. Done when: export test to a protected folder passes and a scan of staging during and after the run finds no plain file.
3. Lock and cancel during the export path leave no staging output. Done when: a test per path.
4. docs/SECURITY.md limits section: protected MP4/MOV outputs are fragmented (moov first); AVI/GIF/WAV conversions into a protected folder still pass through restricted staging until 3600s3h/3600s3c. Done when: the text is in and `npm run typecheck` passes.

Manager decisions (already made): protected MP4/MOV are fragmented with moov first; seek-needing formats stay on restricted staging with a visible note until 3600s3h (mmenc:) or 3600s3c scratch; deliverOutputs accepts an already-encrypted file (no second encryption, no plain copy). Adopted items are listed without a sha256 (computed lazily by the Library when needed). Sealing applies only when the job writes into the area's staging (`library.temp`), not when the user chose "keep the file" in a normal folder.
