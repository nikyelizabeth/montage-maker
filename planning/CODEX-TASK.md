# Task

Status: done
Id: PREP-1.6.20
Release: 1.6.20
Lane: A
Model: sonnet
Agents: claude
Size: small
Depends: QA-1.6.20
Owns: docs/whats-new / release notes for 1.6.20, planning/reports/PREP-1.6.20.md, version bump files only as release-auto expects
Must-not-touch: stable checkout/data; publishing by hand; runner/release-auto internals except documented prep inputs
Tests: npm run typecheck; npm test; npm run build (prep evidence)
Patent: none

# Goal
Prep 1.6.20 for release-auto: whatâ€™s new / release notes covering C1â€“C4, scene detect/apply, optional enhance model packs (download); confirm QA Result done and no critical/high; gather one-line notes from feature tasks.

# Acceptance
- Release notes truthful (no mock features); deferred AE still/video enhance stated as not in this cut if UI mentions packs.
- PREP report green before R-release.

# Checkpoints
1. Collect release notes from feature reports.
2. Confirm QA gate + health.
3. Report ready for R-release-1.6.20.

## Manager addition (2026-11-20 19:20 UTC, REPLACES the 18:25 installer-check note)
DO NOT run any silent install or uninstall of the built installer (not to %TEMP%, not anywhere). On 2026-11-20 a %TEMP% verify install + silent uninstall of 1.6.17 deleted the owner's real install (%LOCALAPPDATA%\Programs\Montage Maker). Until FIX-NSIS-temp-install-isolation is done AND the owner explicitly approves a live installer test, installer checks are static only: hash the installer, list its contents (7z l / electron-builder output), confirm the vault sidecar + .sha256 are inside and match, and record "live install test deferred (manager hold)". Never touch %LOCALAPPDATA%\Programs\Montage Maker.
