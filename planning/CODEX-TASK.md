## STATE (updated 2026-11-21 by Claude)
Last commit: see git log (PREP-1.6.22)
Done: CP1 notes, CP2 gate check, CP3 report
Next action: runner's R-release-1.6.22
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: PREP-1.6.22
Release: 1.6.22
Lane: A
Model: sonnet
Agents: claude
Size: small
Depends: QA-1.6.22, FIX-REVIEW-1.6.22-ml-keyframed-export
Owns: docs/whats-new / release notes for 1.6.22, planning/reports/PREP-1.6.22.md, version bump files only as release-auto expects
Must-not-touch: stable checkout/data; publishing by hand; runner/release-auto internals except documented prep inputs; **NO live install/uninstall** (manager hold) â€” static installer checks only; never run npm install that drops node_modules/electron/dist
Tests: npm run typecheck; npm test; npm run build (prep evidence); static installer/package inspections only (no live install/uninstall)
Patent: none

# Goal
Prep 1.6.22 for release-auto: whatâ€™s new / release notes covering Shared layers first slice (layer contract, blends, masks/garbage mattes, luma key, adjustment layers, PiP/split templates, shot match via C3); confirm QA Result done and no critical/high; gather one-line notes from feature tasks. Static installer checks only.

# Acceptance
- Release notes truthful (no mock features); deferred depth/relight/NR/rolling-shutter/hyperlapse/chroma/Capture/Documents stated as not in this cut if UI could imply them.
- Confirm GPU compositor not shipped as production path.
- PREP report green before R-release.
- No live install/uninstall performed by the agent.

# Checkpoints
1. Collect release notes from feature reports.
2. Confirm QA gate + health; static package checks only.
3. Report ready for R-release-1.6.22.
