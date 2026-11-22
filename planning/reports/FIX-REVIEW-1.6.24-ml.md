# FIX-REVIEW-1.6.24-ml

Agent: claude (Sonnet 5.5)
Result: done

Fixes all four findings of planning/reports/REVIEW-1.6.24.md.

| Finding | Change |
|---|---|
| M1 | New "Documents and PDF (1.6.24)" section in docs/SECURITY.md (untrusted PDF threat model, `PDF_BYTES_MAX` 2 MB, `ignoreEncryption:false`, KaTeX trust posture, visual stamp only). |
| M2 | Verified (no code change needed): `src/main/ipcGuard.ts:95-100` denies `window.open` and blocks `will-navigate`/`will-redirect` to non-app URLs for app windows, so the blob: PDF iframe cannot navigate or open windows. No `sandbox` attribute added (would break the Chromium viewer; unverified). Documented in SECURITY.md. New test in test/documentPdf.test.ts: a sealed protected project holds no plaintext `%PDF` header, no base64 PDF body, and round-trips. |
| L1 | `src/shared/documents/mathRender.ts`: explicit `trust:false`, `maxExpand:1000`, `maxSize:50`. Test in test/documentScriptMathMaps.test.ts: `\href`, `\url`, `\includegraphics` emit no anchor/img/href. |
| L2 | docs/DEPENDENCIES.md katex resolved version corrected to 0.16.47 (MIT). `npm audit --omit=dev` still owed with next PQ-8 (not run here; package files off-limits). |

## Tests
- `node --import ./test/ts-hooks.mjs --test test/documentPdf.test.ts test/documentScriptMathMaps.test.ts` → tests 15, pass 15, fail 0.
- `npm run typecheck` → clean.
- `npm test` → tests 6728, pass 6716, fail 0, skipped 12.

QA-1.6.24 can re-run. No follow-ups.
