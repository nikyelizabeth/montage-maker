# Task (PROPOSED — not queued; needs owner "yes" on planning/roadmap/FOUNDATIONS-MILESTONE.md, then manager places it)

Status: proposed
Model: sonnet
Agents: claude
Id: FS2c-ai-validated-ops-governance
Release: Foundations Stage 2 (private)
Lane: A
Size: small
Depends: FS1z-stage1-exit-evidence
Owns: scripts/lint-boundaries* (rule only), its allowlist json, test/ for the lint rule, planning/reports/FS2c-ai-validated-ops-governance.md
Must-not-touch: assistant feature behaviour, src/shared/commands.ts semantics
Tests: lint rule test with violating fixture; npm run lint:boundaries; npm run typecheck

# Goal
AI/automation may mutate the project only through the command registry / typed ops (with undo, snapshot, audit). The existing governance check moves from WARN to FAIL.

## Size / risk · adapter · rollback
Small · Low. Adapter: allowlist of current violations that may only shrink. Rollback: rule level back to WARN.

## Checkpoints
1. Locate the current WARN rule and its hits. Done when report lists them.
2. FAIL level + shrink-only allowlist + fixture test. Done when fixture fails, current tree passes.

## Go/no-go
lint:boundaries passes on develop; fixture violation fails.

## Manager decisions already made
- Allowlist may only shrink (same rule as ui-layers-allowlist).
