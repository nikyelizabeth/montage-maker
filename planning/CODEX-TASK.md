## STATE (updated 2026-11-20 by claude)
Last commit: see git log (REVIEW-1.6.20 report commit)
Done: REVIEW-1.6.20 (typecheck clean; npm test 6421 tests, 6411 pass, 0 fail, 10 skipped; build ok)
Next action: run queued FIX-REVIEW-1.6.20-ml (0700z1), then QA-1.6.20.
Failing: none
Files in progress (uncommitted): none of mine (entry tree dirty: planning/app, docs/HEALTH.md, journeys results)

# Task

Status: done
Id: REVIEW-1.6.20
Release: 1.6.20
Lane: A
Model: opus
Agents: claude-opus,claude
Size: large
Depends: COLOUR-C1, COLOUR-C2, COLOUR-C3, COLOUR-C4, NF3-detect, NF3-apply, AE-manifest, AE-download, UIREVIEW-COLOUR-C1, R-release-1.6.19
Owns: planning/reports/REVIEW-1.6.20.md; bounded fixes via new numbered tasks before QA
Must-not-touch: stable checkout/data; runner/release scripts
Tests: npm run typecheck; npm test; npm run build (evidence in report); security-first review of all 1.6.20 commits since prior release
Patent: review user-initiated AI/network paths (Aâ€“E)

# Goal
Review every 1.6.20 commit vs task acceptance and security first (protected media/analysis/model stores, untrusted LUT/grade paste, model pin/verify, no GPL in product, preview/export colour parity, no brand names). Fix small findings in-session; queue FIX-REVIEW-1.6.20-ml (and friends) before QA.

# Acceptance
- Findings table ranked critical/high/medium/low in the report.
- No untracked critical/high remains unqueued.
- Result: done only when review complete; CODEX-LOG line appended.

# Checkpoints
1. Inventory commits/ids; security pass.
2. Fix small or file FIX-REVIEW-* before QA.
3. Report + log.


## Runner 2026-11-20T14:26:58: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.

