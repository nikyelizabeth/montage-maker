# Task

Status: done
Id: PREP-1.6.24
Release: 1.6.24
Lane: A
Model: sonnet
Agents: claude
Size: small
Depends: QA-1.6.24, FIX-QA-1.6.24-gates
Owns: docs/whats-new / release notes for 1.6.24, planning/reports/PREP-1.6.24.md, version bump files only as release-auto expects
Must-not-touch: stable checkout/data; publishing by hand; runner/release-auto internals except documented prep inputs; **NO live install/uninstall** (manager hold) â€” static installer checks only; never run npm install that drops node_modules/electron/dist
Tests: npm run typecheck; npm test; npm run build (prep evidence); static installer/package inspections only (no live install/uninstall)
Patent: none

# Goal
Prep 1.6.24 for release-auto: whatâ€™s new / release notes covering Documents core (workspace, script/mind maps/math, timecode/lyrics/outline, backlinks/tasks/versions, chord track, PDF annotate/visual sign, hygiene); confirm QA Result done and no critical/high. Static installer checks only.

# Acceptance
- Release notes truthful (no mock features); deferred Documents-depth / crypto PDF sign stated as not in this cut if UI could imply them.
- Confirm no GPL PDF; KaTeX/licence rows present; Mac/Linux labelled honestly if applicable.
- PREP report green before R-release.
- No live install/uninstall performed by the agent.

# Checkpoints
1. Collect release notes from feature reports.
2. Confirm QA gate + health; static package checks only.
3. Report ready for R-release-1.6.24.
