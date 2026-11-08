Status: queued
Model: sonnet
Id: UX-qa-ui-a11y-studio-switch
Release: 1.6.8
Lane: A
Size: small
Depends: UX-qa-ui-high-triage-b
Owns: src/renderer/src/ (Studio switch + Music popover button only), planning/reports/
Must-not-touch: native/, export pipeline, project data format, test/ui/baselines

## Goal
Fix the two real axe `label-content-name-mismatch` (serious) hits found by qa:ui (see planning/reports/qa-ui-triage.md): `button[aria-label="Combined (switch Studio)"]` (all surfaces) and the Music-surface `button[aria-haspopup="dialog"]`. Visible text must be contained in the accessible name.

## Checkpoints
1. Make the accessible names start with the visible label. Done when `--matrix=smoke` shows no `label-content-name-mismatch` rows.
2. typecheck + touched unit tests pass.

## Manager decisions
- Do not change visible labels; change aria-label only.
