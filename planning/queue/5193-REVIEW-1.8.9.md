# Task

Status: queued
Model: sonnet
Id: REVIEW-1.8.9
Release: 1.8.9
Lane: A
Size: medium
Owns: bounded audited fixes (small), planning/reports/, follow-up queue files
Must-not-touch: stable checkout/data, runner scripts, unrelated modules
Tests: npm run typecheck; tests of every fixed file; npm test; npm run build
Depends: post-demo
Output: validated SHA(s), planning/reports/REVIEW-1.8.9.md

## Checkpoints
1. Review every commit since 1.8.8 against the 5162-5184 task files, security first (recording loss, protected-data plaintext, cue-sheet formula injection, conform integrity, export parity, hostile imported text, stale-take attachment). Check the haiku-model tasks (PQ8, post-audit, Foley-cues, SFX-search, SFX-place, cue-sheet-data, cue-sheet-export, post-debt, post-help-i18n, post-demo) line by line. Done when the report lists commit | task | verdict.
2. Fix small findings now (with tests); larger ones become follow-up queue files before QA-1.8.9. Done when no critical/high is open or each has a fix task named.
3. Confirm DEFERRED-FEATURES.md/DEPENDENCIES.md/notices list every blocked item and new licence. Done when the report quotes the rows.

Acceptance: planning/replan/POST-1.8.9-COMMON.md (binding). Commit: `1.8.9 review: REVIEW-1.8.9 ... (Claude)`.
