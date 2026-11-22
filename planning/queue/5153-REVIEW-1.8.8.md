# Task

Status: queued
Model: sonnet
Id: REVIEW-1.8.8
Release: 1.8.8
Lane: A
Size: medium
Owns: bounded audited fixes (small), planning/reports/, follow-up queue files
Must-not-touch: stable checkout/data, runner scripts, unrelated modules
Tests: npm run typecheck; tests of every fixed file; npm test; npm run build
Depends: IMM-bench-journeys
Output: validated SHA(s), planning/reports/REVIEW-1.8.8.md

## Checkpoints
1. Review every commit since 1.8.7 against the 5122-5140 task files, security first (protected-data plaintext, key handling, hostile ADM input, RT callback allocation, stereo lazy-load). Also check the haiku-model tasks (PQ8, debt-flags, help-i18n-demo) line by line. Done when the report lists commit | task | verdict.
2. Fix small findings now (with tests); larger ones become follow-up queue files before QA-1.8.8. Done when no critical/high is open or each has a fix task named.
3. Confirm DEFERRED-FEATURES.md rows exist for Dolby and any unshippable HRTF/ADM/IAMF component, and that DEPENDENCIES.md/notices list every new licence. Done when the report quotes the rows.

Acceptance: planning/replan/IMM-1.8.8-COMMON.md (binding). Commit: `1.8.8 review: REVIEW-1.8.8 ... (Claude)`.
