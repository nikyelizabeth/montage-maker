## STATE (updated 2026-11-20 by Claude)
Last commit: see git log (REVIEW-1.6.18 partial)
Done: cp1 (AI/credentials/endpoints/search security pass), fix for saved-key relay
Next action: follow-up queue/0500z1b-REVIEW-1.6.18b.md covers remaining CE/UI review
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus,claude
Id: REVIEW-1.6.18
Release: 1.6.18
Lane: A
Size: large
Depends: AI-registry, AI-credentials, AI-endpoints, AI-openai, AI-adapters, AI-provider-ui, LA-discovery, LA-controls, analysis-cache, SF4-index, SF4-search, CX1-search
Owns: planning/reports/REVIEW-1.6.18.md, docs release/evidence records; bounded fixes via new numbered tasks before QA
Must-not-touch: stable checkout/data, runner/release scripts
Tests: npm run typecheck; npm test; npm run build (evidence in report); security-first review of all 1.6.18 commits since prior release
Patent: none known
Common: COMMON.md

## Goal
Review every 1.6.18 commit vs task acceptance and security first (keys, SSRF, protected media, rawKeyBan, no network without opt-in, no GPL models in product). Fix small findings in-session; queue FIX-REVIEW-1.6.18-ml (and friends) for the rest before QA. Sonnet/Opus whole-stage review per CURRENT-RULES; qa-engineer only if used as whole-stage gate companion.

## Checkpoints
1. Inventory commits/ids for 1.6.18; security pass (credentials, endpoints, sealed analysis). Done when findings table is in the report ranked critical/high/medium/low.
2. Fix small issues or file FIX-REVIEW-* tasks numbered before QA. Done when no untracked critical/high remains unqueued.
3. Report `Result: done` only when review complete; append CODEX-LOG line.
