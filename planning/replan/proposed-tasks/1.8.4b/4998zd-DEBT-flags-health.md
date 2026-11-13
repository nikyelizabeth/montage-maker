# Task

Status: queued
Model: sonnet
Agents: claude
Id: DEBT-flags-health-3D
Release: 1.8.4b
Lane: A
Size: small
Depends: HELP-tutorials-3D
Owns: src/shared/featureFlags (flag `compositing3d` registration and default), docs/ (flag + known-limits notes), planning/reports/DEBT-flags-health-3D.md, docs/MAP.md
Must-not-touch: stable checkout/data, feature behaviour
Tests: typecheck; flag tests; `npm run health:check` (must pass, flaky reruns recorded in docs/FLAKY.md)
Output: commit sha

## Goal
Close the release: confirm every dark/unfinished piece is behind `compositing3d` (default decided by the manager at release: on when QA passes), list known limits (point-light shadows, compressed glTF, FBX deferred, real-time blur approximation, tracker producer in 1.8.18), run the health check, regenerate/check the MAP, and record debts in HANDOFF "Unresolved issues".

## Numbered checkpoints
1. Flags. Done when the flag gates every entry point (test lists them).
2. Health. Done when `npm run health:check` output is quoted with no new serious regression.
3. Debts. Done when limits and deferred items are in the report and HANDOFF.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit as "1.8.4b 3D: DEBT-flags-health-3D ... (Claude)"; update STATE before commit/stop.
