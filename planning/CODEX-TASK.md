# Task

Status: done
Id: QA-1.7.3b
Release: 1.7.3
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: FIX-REVIEW-1.7.3-dest, FIX-health-ImageWorkspace
Owns: planning/reports/QA-1.7.3b.md; docs/FLAKY.md entries only for fail-then-pass (never quarantine protected/encryption)
Must-not-touch: stable checkout/data; publishing; weakening gates; live install/uninstall; GPL/Lensfun; purchases
Tests: npm run typecheck; full npm test; npm run build; npm run health:check; npm run audit:release; npm run bench:budgets; npm run journeys; npm run docs:map:check; image suites; qa:ui pr matrix if time allows
Patent: no network AI

# Goal
Re-run the 1.7.3 QA gate after the two fixes. Same acceptance as QA-1.7.3 (see planning/reports/QA-1.7.3.md for the baseline: typecheck, npm test 6947/0 fail, build, audit, bench, journeys were green; health and docs:map were the failures). Result: done only with no critical/high open.

# Checkpoints
1. Run the full list; record verbatim.
2. Report; Status done only when clean.
