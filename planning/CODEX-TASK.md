## STATE (updated 2026-11-20 by claude)
Last commit: see git log (PREP-1.6.18 prep commit)
Done: cp1 gate check, cp2 notes+version+docs+test+build, installer static check
Next action: runner's R-release-1.6.18
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Agents: claude-opus,claude,cursor
Id: PREP-1.6.18
Release: 1.6.18
Lane: A
Size: small
Depends: QA-1.6.18, REVIEW-1.6.18b, QA-1.6.18b, QA-1.6.18c, QA-1.6.18d
Owns: package.json version fields, docs/whats-new, release notes, docs/HANDOFF.md, docs/CHECKLIST.md, planning/reports/PREP-1.6.18.md
Must-not-touch: stable checkout/data, release-auto.ps1, runner files
Tests: npm run typecheck; npm test; npm run build
Patent: none known
Common: COMMON.md

## Goal
Release prep: what's-new for AI foundation (providers, local runtimes, analysis cache, smart search), version bump to 1.6.18, HANDOFF/CHECKLIST current, clean main checkout preconditions (CURRENT-RULES: golden files LF).

## Checkpoints
1. Latest QA is `Result: done`, no critical/high (check content, never ancestry). Done when quoted.
2. Notes + version + docs committed. Done when full test + build output is quoted in `planning/reports/PREP-1.6.18.md`.

## Manager addition (2026-11-20 19:20 UTC, REPLACES the 18:25 installer-check note)
DO NOT run any silent install or uninstall of the built installer (not to %TEMP%, not anywhere). On 2026-11-20 a %TEMP% verify install + silent uninstall of 1.6.17 deleted the owner's real install (%LOCALAPPDATA%\Programs\Montage Maker). Until FIX-NSIS-temp-install-isolation is done AND the owner explicitly approves a live installer test, installer checks are static only: hash the installer, list its contents (7z l / electron-builder output), confirm the vault sidecar + .sha256 are inside and match, and record "live install test deferred (manager hold)". Never touch %LOCALAPPDATA%\Programs\Montage Maker.

## Manager addition (2026-11-20 20:36 UTC): installer guard
FIX-NSIS (0175aab1d) added build/installer.nsh customInit that refuses a SILENT install to a folder other than the registered one. Statically confirm (read the guard + electron-updater NSIS invocation) that a normal silent auto-update into the SAME registered folder is still allowed, and that interactive installs are unaffected. Quote the lines. Still no live install/uninstall.
