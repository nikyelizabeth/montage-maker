# Task

Status: done
Id: PREP-1.6.23
Release: 1.6.23
Lane: A
Model: sonnet
Agents: claude
Size: small
Depends: QA-1.6.23, FIX-REVIEW-1.6.23-capture-guard, FIX-QA-1.6.23-health
Owns: docs/whats-new / release notes for 1.6.23, planning/reports/PREP-1.6.23.md, version bump files only as release-auto expects
Must-not-touch: stable checkout/data; publishing by hand; runner/release-auto internals except documented prep inputs; **NO live install/uninstall** (manager hold) â€” static installer checks only; never run npm install that drops node_modules/electron/dist
Tests: npm run typecheck; npm test; npm run build (prep evidence); static installer/package inspections only (no live install/uninstall)
Patent: none

# Goal
Prep 1.6.23 for release-auto: whatâ€™s new / release notes covering Capture engine core (contract, record core, separate audio, markers/save-last, profiles, scheduled recording, game capture OS-API, quick trim + parity notes + 4K60 budget); confirm QA Result done and no critical/high. Static installer checks only.

# Acceptance
- Release notes truthful (no mock features); deferred Capture-depth / Documents / Live streaming stated as not in this cut if UI could imply them.
- Confirm no libobs/GPL; no anti-cheat bypass; Mac/Linux labelled honestly.
- PREP report green before R-release.
- No live install/uninstall performed by the agent.

# Checkpoints
1. Collect release notes from feature reports.
2. Confirm QA gate + health; static package checks only.
3. Report ready for R-release-1.6.23.
