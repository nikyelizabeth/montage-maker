# Task

Status: done
Id: QA-1.6.22
Release: 1.6.22
Lane: A
Model: sonnet
Agents: claude
Size: large
Depends: REVIEW-1.6.22, FIX-REVIEW-1.6.22-ml, FIX-REVIEW-1.6.22-ml-keyframed-export
Owns: planning/reports/QA-1.6.22.md, docs/FLAKY.md (flake rows only)
Must-not-touch: stable checkout/data; weakening security/parity tests; runner/release scripts
Tests: npm run typecheck; npm test; npm run build; npm run build:native + test:native if touched; npm run health:check; npm run qa:ui -- --matrix=pr (blocking); journeys relevant to compositing/layers; hardware via hw.ps1 when needed
Patent: none beyond feature tasks

# Goal
Release QA for 1.6.22 Shared layers first slice: LAY-contract, blend, masks (+ garbage mattes), luma key, adjustment layers, PiP/split templates, shot match (C3 reuse). Result: done only with no critical/high open. Hardware lacking = â€œuntestedâ€, not a blocker unless it hides critical/high risk.

# Acceptance
- Quote real command output/counts; record flakes in FLAKY.md.
- qa:ui pr matrix blocking failures = high.
- Confirm every compositing feature has preview/export parity evidence; GPU compositor not required for pass.
- Confirm depth/relight/NR/rolling-shutter/hyperlapse **not** claimed shipped.
- Report lists journey status first.

# Checkpoints
1. Run typecheck, full test, build, health.
2. qa:ui pr + relevant harness/journeys + parity samples.
3. Report Result done|partial with follow-ups numbered before prep if needed.
