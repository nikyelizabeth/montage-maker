## STATE (updated 2026-11-20 by claude)
Last commit: see git log (REVIEW-1.6.19)
Done: cp1 review + report, cp2 high fixed, mediums queued as 0600z1-FIX-REVIEW-1.6.19-ml, cp3 report
Next action: none (task done; QA-1.6.19 follows the fix task)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus,claude
Id: REVIEW-1.6.19
Release: 1.6.19
Lane: A
Size: large
Depends: COLOUR-deps, COLOUR-model, COLOUR-K5, COLOUR-K6, COLOUR-SF12, COLOUR-parity, COLOUR-HDR, COLOUR-HEIC, COLOUR-lens, COLOUR-RAW, COLOUR-help-i18n-debt, UIREVIEW-COLOUR-K5
Owns: planning/reports/REVIEW-1.6.19.md, docs release/evidence records; bounded fixes via new numbered tasks before QA
Must-not-touch: stable checkout/data, runner/release scripts
Tests: npm run typecheck; npm test; npm run build (evidence in report); security-first review of all 1.6.19 commits since prior release
Patent: none known
Common: COMMON.md

## Goal
Review every 1.6.19 commit vs task acceptance and security first (protected media/LUT/RAW paths, untrusted `.cube` parse, licence notices for RAW/HEIC/lens profiles, no GPL in product, preview/export parity). Fix small findings in-session; queue FIX-REVIEW-1.6.19-ml (and friends) for the rest before QA.

## Checkpoints
1. Inventory commits/ids for 1.6.19; security pass. Done when findings table is in the report ranked critical/high/medium/low.
2. Fix small issues or file FIX-REVIEW-* tasks numbered before QA. Done when no untracked critical/high remains unqueued.
3. Report `Result: done` only when review complete; append CODEX-LOG line.
