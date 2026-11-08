# Task

Status: queued
Model: sonnet
Id: RM-reconciliation-audit

## Goal
Docs/planning only. RH-4 from planning/roadmap/ADDENDUM-REVIEW-HARDENING-2026-11-06.txt. (1) Copy planning/roadmap/ADDENDUM-REVIEW-HARDENING-2026-11-06.txt to docs/roadmap/, add inventory rows RH-1..RH-4 and the two new milestones; copy the updated planning/roadmap/RELEASE-MAP.md over docs/roadmap/RELEASE-MAP.md and refresh the release map in docs/ROADMAP.md (older maps labelled superseded). (2) Audit: list every approved addendum in planning/roadmap/ (ADDENDUM-*, OWNER-*, DECISIONS, DIRECTIVE) and every feature-inventory row; for each feature id or requirement line, find the milestone in RELEASE-MAP.md and the PLAN or task file that carries it. Write planning/reports/RECONCILIATION-2026-11-06.md with: covered (milestone + file), UNSCHEDULED (no milestone), CONFLICTING (two milestones or contradictory text), and DEFERRED-BY-OWNER (with the decision). For every UNSCHEDULED item that an owner approval covers, append a note to the right PLAN file (by milestone) so it is planned; never delete anything; list anything needing an owner decision at the top. Commit only docs/ changes ("Docs: reconciliation audit 2026-11-06", Codex adds "(Codex)").

Also (owner 2026-11-06 04:03): copy planning/roadmap/ADDENDUM-SUITE-PRINCIPLES-2026-11-06.txt to docs/roadmap/ and add inventory rows SP-1..SP-3 (status "d: planned", milestones per the addendum) in the same commit.

Also (owner 2026-11-06 04:06): copy planning/roadmap/ADDENDUM-PRO-WORKFLOW-2026-11-06.txt and the updated FUTURE-PLANS.md to docs/roadmap/, add inventory rows PW-1..PW-10 (PW-7 as "f: future, not scheduled") and the Production timeline direction, in the same commit; include them in the audit.

Also (owner 2026-11-06 04:17): copy planning/roadmap/ADDENDUM-PRODUCTION-FEATURES-2026-11-06.txt and the updated FUTURE-PLANS.md and RELEASE-MAP.md to docs/roadmap/, add inventory rows PF2-1..PF2-9 (PF2-5 as "f: future, not scheduled") in the same commit; include them in the audit.
