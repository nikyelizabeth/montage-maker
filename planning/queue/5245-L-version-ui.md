# Task

Status: queued
Model: haiku
Id: L-version-ui
Release: 1.8.11
Lane: A
Size: small
Owns: src/renderer/src/ existing variation navigator/Inspector; src/shared/ command catalogue; docs/help/video/language-versions.md; test/ command tests
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: npm run typecheck; variation command tests; real isolated harness (planning/hw.ps1 check)
Depends: L-language-model
Output: commit SHA(s) + planning/reports/L-version-ui.md

## Goal
Add/select/rename language variants through the existing navigator and undo commands (one command = one registry entry in src/shared/commands.ts, Ctrl K searchable); show original language and inherited/override badges. UI locale stays independent of production language. Reset to source is explicit and reversible. Journey: J4 stage 5.

## Numbered checkpoints
1. Audit (shared).
2. UI. Done when: harness switches en/fr/ar across Video/Combined/Documents; source and overrides survive reopen and undo; Quick/Standard/Pro preserve modified data; empty/loading/error/cancel states and offline help work; real screenshots recorded (all themes per the all-themes gate, 100/150 % scale).
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/1.8.11/SHARED-ACCEPTANCE.md in full (binding). UI task: follow with a UIREVIEW per CURRENT-RULES (one review + one fix round max).
