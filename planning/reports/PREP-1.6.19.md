# PREP-1.6.19 report

Agent: Claude
Result: done

## Checkpoint 1: gate
Latest QA is QA-1.6.19c (planning/reports/QA-1.6.19c.md): `Result: done (no critical/high open; PREP-1.6.19 may run ...)`. Earlier QA-1.6.19 / QA-1.6.19b / FIX-QA-1.6.19b/c are `partial`; their open items were closed by FIX-QA-1.6.19, 19d and QA-1.6.19c (native gate at concurrency 1). FIX-QA-1.6.19d and 19e are `done`. Carried risk: CLAP editor-shown flake (FIX-QA-1.6.19e added a 15 s wait + diag; 3 full test:native runs green).

## Checkpoint 2: notes, version, docs
- package.json and package-lock.json (two places): 1.6.18 -> 1.6.19.
- docs/help/whats-new.md already contained "Release 1.6.19: Colour grade, LUTs, lens, HEIC" (grade, user LUTs, export-as-LUT, lens, HEIC decoder, RAW unsupported); no change needed.
- docs/HANDOFF.md, docs/CHECKLIST.md updated; exact next step is the runner's `R-release-1.6.19`.
- `npm run typecheck`: clean (tsc --noEmit, no output).
- `npm test`: `tests 6421 / pass 6411 / fail 0 / cancelled 0 / skipped 10`.
- `npm run build`: electron-vite build succeeded (main, preload, renderer all "built"); only the two pre-existing INEFFECTIVE_DYNAMIC_IMPORT warnings.

## Licence checks (manager addition)
- **HEIC fallback**: not merged into a bundle chunk. `out/main/image-worker-DPBlbBwT.js` (1.40 kB) contains `let heic_decode = require("heic-decode");`, so heic-decode (ISC) and its dependency libheif-js (LGPL-3.0, `node_modules/libheif-js/{LICENSE,libheif-wasm,...}`) stay separate npm modules resolved at run time. `electron.vite.config.ts` has no bundling override and `package.json` `build.files` ships `node_modules` normally (not asarUnpack: they sit inside app.asar as separate files, replaceable by repacking; counsel confirmation of the LGPL packaged layout remains open per scripts/legal/sbom.mjs). Notices line (src/shared/notices.ts:22): `heic-decode ... licence: 'ISC; libheif is LGPL-3.0'`. Not verified: I did not build or list the packaged app.asar (no installer built here; runner builds it).
- **Lens**: no Lensfun code or data. `grep -ril lensfun out src/main src/shared` finds only comments/disclaimer text (builtinLensProfiles.ts:4,14; lensProfile.ts:3,42), the generated help page, and the renderer help text; no dependency in package.json. DEPENDENCIES.md rows 127-128 mark Lensfun deferred 1.6.21+.
- **RAW**: not shipped. COLOUR-RAW was `partial` (LibRaw licence matrix only, decoder deferred); no RAW code/library in package.json; What's new says RAW is unsupported.

## Installer (static only)
No install/uninstall run; live install test deferred (manager hold). No installer was built or hashed in this task, so vault sidecar/.sha256 contents were not checked here; deferred to the runner's release-auto.ps1. Never touched %LOCALAPPDATA%\Programs\Montage Maker.

## Follow-ups
None. Untested: live installer run, packaged app.asar contents, real-hardware checks.
