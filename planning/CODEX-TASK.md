# Task

Status: done
Id: QA-1.6.20
Release: 1.6.20
Lane: A
Model: sonnet
Agents: claude
Size: large
Depends: REVIEW-1.6.20, FIX-REVIEW-1.6.20-ml
Owns: planning/reports/QA-1.6.20.md, docs/FLAKY.md (flake rows only)
Must-not-touch: stable checkout/data; weakening security/parity tests; runner/release scripts
Tests: npm run typecheck; npm test; npm run build; npm run build:native + test:native if touched; npm run health:check; npm run qa:ui -- --matrix=pr (blocking); journeys relevant to colour + scene; hardware via hw.ps1 when needed
Patent: none beyond feature tasks

# Goal
Release QA for 1.6.20 remainder bridge: colour C1â€“C4, NF3, AE manifest/download. Result: done only with no critical/high open. Hardware lacking = â€œuntestedâ€, not a blocker unless it hides critical/high risk.

# Acceptance
- Quote real command output/counts; record flakes in FLAKY.md.
- qa:ui pr matrix blocking failures = high.
- Report lists journey status first.

# Checkpoints
1. Run typecheck, full test, build, health.
2. qa:ui pr + relevant harness/journeys.
3. Report Result done|partial with follow-ups numbered before prep if needed.
