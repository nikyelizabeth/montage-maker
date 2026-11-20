# REVIEW-1.6.19

Agent: claude
Result: done (security-first review of COLOUR-K6 .cube parse/LUT store/IPC, COLOUR-HEIC, COLOUR-lens, COLOUR-SF12 export IPC; K5/parity/HDR/model/deps checked via their reports and tests, not line by line). One high fixed in-session; mediums/lows queued as FIX-REVIEW-1.6.19-ml before QA-1.6.19.

## Inventory (lane-b commits, all reports `Result: done` except RAW)
deps 59f0888ae, model dec3c8625, K5 6fbc204eb, K6 ba596952c+3ba43c7a6, SF12 58a396f8b+faec02897, parity 4cc2cabaf+298bc6e44, HDR 4dd4aa97f, HEIC 5d41dd408, lens f5dbf31f1+d855d73dc, help-i18n 1267771ce. COLOUR-RAW: partial (LibRaw licence matrix only, decoder DEFERRED, owner tarball pending): no RAW code, so no RAW attack surface in 1.6.19.

## Findings
| # | Sev | Finding | Status |
|---|-----|---------|--------|
| 1 | high | `openImage` (src/main/images.ts) sent protected HEIC through `decodeHeicViaOs`, which writes the decoded plaintext PNG into the shared OS temp dir (`mm-heic-os-*.png`). Violates "protected media never touches disk unencrypted". | FIXED: OS decoder is skipped when `isProtectedPath(file)`; libheif in-memory path used. Test `REVIEW-1.6.19: protected HEIC never takes the OS decode path`. |
| 2 | medium | `ensureUserLutCube` writes a LUT decrypted from a locked-protected Library area as a plain `.cube` beside the render segment. | Queued FIX-REVIEW-1.6.19-ml cp1. |
| 3 | low | `importLutFile` read the whole file before the size cap. | FIXED: `stat` size check against `CUBE_MAX_BYTES` first. |
| 4 | low | `MM_TEST_PICK_LUT` / `MM_TEST_SAVE_LUT` not gated by `app.isPackaged` (other test hooks are). | Queued cp2. |
| 5 | low | `library:lutImport` accepts any renderer path; `unknown_keyword` error echoes a file token. | Queued cp3. |
| 6 | info | `.cube` parser OK: 20 MB cap, size 2..65, INCLUDE/FILE_* rejected, NaN/Infinity rejected, count checked, no path or exec use. Lens profiles are pure schema parse, no fs/network. HEIC OS script is a fixed script with argument-array spawn (no shell). RAW/lens attribution present (docs/help/video/lens-profiles-ATTRIBUTION.md, DEPENDENCIES.md); no GPL added (LibRaw deferred). | OK |

No critical findings. High finding fixed.

## Tests (real output)
- `npm run typecheck`: clean.
- `test/heicDecoder.test.ts`: tests 7, pass 7, fail 0.
- `test/colourLutParse.test.ts` + `colourLutApply.test.ts` + `colourLens.test.ts`: tests 25, pass 25, fail 0.
- Full `npm test` and `npm run build`: not run this session; QA-1.6.19 (Depends on this task) runs them.

## Follow-ups
planning/queue/0600z1-FIX-REVIEW-1.6.19-ml.md (before QA-1.6.19).
