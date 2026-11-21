# Task

Status: done
Model: sonnet
Agents: claude-opus,claude,cursor
Id: PREP-1.6.19
Release: 1.6.19
Lane: A
Size: small
Depends: QA-1.6.19, FIX-QA-1.6.19, QA-1.6.19b, FIX-QA-1.6.19b, QA-1.6.19c, FIX-QA-1.6.19c, FIX-QA-1.6.19d
Owns: package.json version fields, docs/whats-new, release notes, docs/HANDOFF.md, docs/CHECKLIST.md, planning/reports/PREP-1.6.19.md
Must-not-touch: stable checkout/data, release-auto.ps1, runner files
Tests: npm run typecheck; npm test; npm run build
Patent: none known
Common: COMMON.md

## Goal
Release prep: what's-new for Shared colour (grade model, K5 correction, LUT import/export, lens correction, HEIC labelling, RAW if shipped), version bump to 1.6.19, HANDOFF/CHECKLIST current, clean main checkout preconditions (CURRENT-RULES: golden files LF).

## Checkpoints
1. Latest QA is `Result: done`, no critical/high (check content, never ancestry). Done when quoted.
2. Notes + version + docs committed. Done when full test + build output is quoted in `planning/reports/PREP-1.6.19.md`.

## Manager addition (2026-11-20 17:55 UTC): licence check
- HEIC fallback: confirm the libheif fallback (heic-decode / libheif-js, LGPL-3) ships as a separate, replaceable module in the packaged app (not merged into a bundle chunk) and is listed with its licence in the notices. If it is bundled, STOP and report (do not ship). Quote the packaged path and the notices line.
- Lens: confirm no Lensfun code or data in the package.
- RAW: confirm the RAW library (if shipped) is licence-clean; otherwise RAW stays deferred.

## Manager addition (2026-11-20 19:20 UTC, REPLACES the 18:25 installer-check note)
DO NOT run any silent install or uninstall of the built installer (not to %TEMP%, not anywhere). On 2026-11-20 a %TEMP% verify install + silent uninstall of 1.6.17 deleted the owner's real install (%LOCALAPPDATA%\Programs\Montage Maker). Until FIX-NSIS-temp-install-isolation is done AND the owner explicitly approves a live installer test, installer checks are static only: hash the installer, list its contents (7z l / electron-builder output), confirm the vault sidecar + .sha256 are inside and match, and record "live install test deferred (manager hold)". Never touch %LOCALAPPDATA%\Programs\Montage Maker.
