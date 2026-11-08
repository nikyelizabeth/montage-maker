# Task

Status: done
Model: sonnet
Id: UX-qa-ui-triage-commit
Release: 1.6.8
Lane: A
Size: small
Depends: none
Owns: planning/app/checks qa:ui harness files changed by 3444f9fc; planning/reports/UX-qa-ui-high-triage-b.md; a11y fixes for .studio-bar-title
Must-not-touch: native/, export, project format

## Why
Manager 06:07 PT: 3444f9fc started a full `qa:ui pr` run in the background, left its harness fix uncommitted and ended its session; the runner waited for the background run. Pick up from there. Never start a long run in the background again â€” run it in the foreground with a timeout, or run only the pages needed.

## Checkpoints
1. `git status` / `git diff planning/app` â€” review and commit the harness fix from 3444f9fc (git add -f) with a clear message.
2. Read the newest qa:ui results (results.json / report) from that run. Write the triage table in planning/reports/UX-qa-ui-high-triage-b.md: per high finding â€” a11y / lint / visual-not-reachable / visual-diff â€” with verdict.
3. Fix the 35 axe label-content-name-mismatch hits on `.studio-bar-title` (accessible name must contain the visible title text). Re-run only the a11y pages (not the full matrix) and show 0 a11y highs.
4. Visual diffs vs old baselines stay for 3444g (baseline refresh after all SIGNOFF PASS). "not reachable" rows: fix the cause if it is the harness; list any real unreachable page as a finding.
5. typecheck, full npm test, build. No follow-up file.
