# FEATURE-jpeg2000-and-cinema-delivery (3514m) — report

Agent: claude-opus
Result: done (Part A encoder settings + import built and tested; export UI/help moved to queued 3514mb by design; Part B plan delivered)

## Journey status
No journey regressed. New: a .jp2/.j2k/.j2c photo or a JPEG 2000 / XDCAM .mxf video can be imported (scan, thumbnail, preview proxy, export pipe all go through the same decode). JPEG 2000 is not yet an export choice (3514mb).

## What and why
Owner 2026-11-09: "add JPEG 2000 if we can". It can, with no new library.

- **Backend choice (measured):** FFmpeg's native `jpeg2000` encoder/decoder is already in our self-built FFmpeg 6.1.1-montage-mirage (LGPL code). Its 5/3 output decodes bit-exact at 8/10/12/16-bit, and it accepts every pixel format we need except `xyz12`. OpenJPEG is not in our build. Through the unused ffmpeg-static binary it measured about 2.2x faster (24 frames of 1080p: 1.9–2.2 s against 4.3–5.2 s) with the same lossless output. **Codex decision:** native for masters; OpenJPEG is recommended for DCP only, because it has cinema profiles and rate control (P-DCP-1).
- **Visually lossless:** 9/7 at `-q:v 3` gives 63.2 dB PSNR (12-bit) against the bit-exact 5/3 decode, at about 65% of the lossless size. q1 gives 65.9 dB / 71%; q5 gives 61.0 dB / 60%.
- **X′Y′Z′:** the native encoder can't take `xyz12`, and a 16-bit integer linear stage would posterise 12-bit shadows (linear 1→2 jumps 57→74 code values). So the conversion runs in 32-bit float: `lut1d` (65536-entry gamma 2.4 decode) → `colorchannelmixer` (Rec.709→XYZ × 48/52.37) → `lut1d` (1/2.6) → `gbrp12le`. It lands within 1 code value of the SMPTE 428-1 formula. D65 white gives (3884, 3961, 4092) against the formula's (3883, 3960, 4092).
- **Rate cap finding:** native `-layer_rates` is not a hard cap. `layer_rates 8` produced 3.4 MB on a noisy 1080p frame, while DCI at 24 fps allows 1,302,083 bytes. This is recorded in the plan.
- **Import:** sharp's libvips has no OpenJPEG (`sharp.format.jp2k` is undefined; reading a .jp2 fails with "unsupported image format"). `sharpInput()` now returns PNG bytes decoded by our FFmpeg. The file's bytes (decrypted in memory for protected Library items) go in on stdin and the PNG comes back on stdout, so nothing is written to disk. Metadata, thumbnails, proxies, custom thumbs and the render still-pipe all work without new branches. A one-entry, 20 s memory cache avoids decoding the same import twice. `.jpf`/`.jpx` (Part 2) are not offered.

## Commits
- ae9131a8 cp1: `src/shared/jpeg2000.ts` (encode args, paths, muxers, problems, DCI numbers, `xyzCubes`, `xyzFilter(dir)`, two-level `filterPath` escaping); registry backend `jpeg2000` (private-only, patent pending review); LEGAL-REVIEW-PACKET §6.4 (items 36–41, in the three categories); DISTRIBUTION-PROFILES row.
- 48f49554 cp2: import (`src/main/j2kDecode.ts`, `images.ts` `sharpInput`); one shared `PROXY_IMAGE_EXTS` (main + renderer used two copies); `DECODE_EXTS`; `.mxf` in `VIDEO_EXTS`.
- cp3 (this commit): the registry backend becomes `status: 'planned'` until 3514mb wires the export. `test/exportBackends.test.ts` treats implemented backends as user-facing export choices, and the full suite caught this. Also adds planning/design/CINEMA-DELIVERY.md, planning/replan/proposed-tasks/PROPOSED-cinema-delivery-dcp-imf.md, queue 3514mb + 3514mb1, report, STATE and log.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/jpeg2000.test.ts`: 11 tests, 11 pass, 0 fail. These cover bit-exact 5/3 at 8/10/12/16-bit (.jp2 and .j2c); all 4096 12-bit codes surviving a round trip; X′Y′Z′ within 1 code for white/black/grey/red/0x204060 with the LUTs in a folder whose name has a space and a comma; MXF holding 3 frames as jpeg2000 and decoding bit-exact; .jp2 (8-bit) and .j2c (12-bit) import decoding to PNG and then sharp, with a max pixel difference of at most 1 (asserted); garbage input rejected; 9/7 smaller than 5/3 and above 50 dB.
- exportBackends + jpeg2000 + codecBackends: 52 tests, 50 pass, 0 fail, 2 skipped (h264_qsv / h264_amf hardware test failed on this PC: pre-existing, named skips).
- webp + animatedWebp + codecBackends: 31/31 pass.
- `npm run typecheck`: clean.
- Full suite, first run: 1 fail (`video backend jpeg2000 (jpeg2000) encodes 1 s ...`: no export format for the codec yet). Fixed by `status: 'planned'`. Re-run: **tests 3907, pass 3904, fail 0, skipped 3** (duration 90.3 s).
- `npm run build`: ok (main 2,923.66 kB, renderer built).
- In-app harness: **not run** in this task. The import check and help screenshots are checkpoint 4 of 3514mb, together with the export UI they document.

## Import into installed editors
Not done: I didn't check which editors are installed on this PC, and nothing may be installed. Moved to 3514mb checkpoint 4 (Resolve/Premiere only if already installed).

## Part B (plan)
planning/design/CINEMA-DELIVERY.md covers DCI/SMPTE requirements, IMF, libraries with licences (verified vs to-verify), validators, licence questions (packet items 36–41), risks and a task list. **Recommended slot: 1.6.14, Shared colour model (OCIO/ACES)**, because the X′Y′Z′ output transform belongs in the OCIO pipeline. The current float LUT chain stays as the reference it must match. The build tasks (P-DCP-1..4, P-IMF-1) are in planning/replan/proposed-tasks/ for the manager to place (planning tasks propose; the manager places). P-DCP-4 (KDM encryption) is a gate: a new encryption policy needs the owner.

## Follow-ups
- planning/queue/3514mb-FEATURE-jpeg2000-master-export.md (1.6.11, opus): Advanced export "JPEG 2000 master", flipping the registry backend to implemented, help page, harness shots + import check, 60 s speed measurement. Manager decisions are listed in the file.
- planning/queue/3514mb1-UIREVIEW-FEATURE-jpeg2000-master-export.md (UI review rule).

## Deviations
- docs/legal/DISTRIBUTION-PROFILES.md: one row. This is not in Owns by name, but test/codecBackends.test.ts requires a row for every registered encoder.
- src/shared/types.ts, src/shared/stillGif.ts, src/main/images.ts, src/main/proxies.ts, src/renderer/src/preview/engine.ts: covered by Owns "import/decode support".

## Manager: delete
- test/j2kProbe.scratch.test.ts (untracked scratch probe, emptied; agents cannot delete files).
