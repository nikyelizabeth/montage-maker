## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (FIX-health-ImageWorkspace)
Done: 1, 2
Next action: none; task complete
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: FIX-health-ImageWorkspace
Release: 1.7.3
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: none
Owns: src/renderer/src/components/image/ImageWorkspace.tsx and new sibling files under src/renderer/src/components/image/; planning/reports/FIX-health-ImageWorkspace.md
Must-not-touch: stable checkout/data; publishing; changing the health baseline to hide the regression
Tests: npm run typecheck; npm run health:check; image UI tests
Patent: none

# Goal
`npm run health:check` (QA-1.7.3) fails: new high-complexity function `ImageWorkspace#1` = 58 (threshold 40), duplication 0.93% vs baseline 0.77%. Reduce the complexity by extracting hooks/sub-components with no behaviour change. Do not run `--update` on the baseline.

# Acceptance
- `npm run health:check` passes with no new serious regression.
- Image UI tests and the image harness check still pass; no visual change.

# Done when
health:check prints pass; typecheck clean.

# Checkpoints
1. Extract the branchy state/handlers out of ImageWorkspace.
2. health:check + image tests; report; Status done.
