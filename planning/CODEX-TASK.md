## STATE (updated 2026-11-21 by claude)
Last commit: a37758b1d (REVIEW-1.6.22 commit follows)
Done: CP1 inventory+security+parity pass, CP2 FIX queued (0900z1), CP3 report+log
Next action: none; runner promotes 0900z1-FIX-REVIEW-1.6.22-ml then QA-1.6.22.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: REVIEW-1.6.22
Release: 1.6.22
Lane: A
Model: opus
Agents: claude-opus,claude
Size: large
Depends: LAY-contract, LAY-blend, LAY-masks, LAY-luma-key, LAY-adjustment, LAY-pip, LAY-shot-match, UIREVIEW-LAY-masks, UIREVIEW-LAY-adjustment, UIREVIEW-LAY-pip, R-release-1.6.21, FIX-UIREVIEW-LAY-masks, FIX-UIREVIEW-LAY-adjustment, FIX-LAY-pip-review-b, FIX-LAY-pip-command
Owns: planning/reports/REVIEW-1.6.22.md; bounded fixes via new numbered tasks before QA
Must-not-touch: stable checkout/data; runner/release scripts
Tests: npm run typecheck; npm test; npm run build (evidence in report); security-first review of all 1.6.22 commits since prior release
Patent: review user-initiated match/key paths (Aâ€“E); no silent network

# Goal
Review every 1.6.22 commit vs task acceptance and security first (protected mask/caches, additive project format, no GPL in product, **preview/export compositing parity**, no brand names, GPU compositor not promoted to production). Fix small findings in-session; queue FIX-REVIEW-1.6.22-ml (and friends) before QA.

# Acceptance
- Findings table ranked critical/high/medium/low in the report.
- No untracked critical/high remains unqueued.
- Result: done only when review complete; CODEX-LOG line appended.

# Checkpoints
1. Inventory commits/ids; security + parity pass.
2. Fix small or file FIX-REVIEW-* before QA.
3. Report + log.
