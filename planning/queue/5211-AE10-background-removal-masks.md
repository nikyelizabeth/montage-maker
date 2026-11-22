# Task

Status: queued
Id: AE10-background-removal-masks
Release: 1.8.10
Lane: A
Agents: claude
Model: sonnet
Size: large
Owns: src/main/enhance/, src/shared/montage/, src/renderer/src/components/ (mask controls only), test/mask*.test.ts (new), docs/help/
Must-not-touch: stable checkout/data, runner infrastructure, the existing mask/effect pipeline contracts (extend, do not replace)
Tests: npm run typecheck; test/mask*.test.ts (new); existing effect tests; full npm test and npm run build before the release's last commit
Depends: AI-SR-super-resolution-foundation
Output: validated commit SHA(s), test output, mask preview screenshots

## Goal
Background removal and subject masks (AE-10): an AI matte as a mask source for the existing mask system, editable and previewable.

## Numbered checkpoints
1. Audit the current mask and effect code (Image Studio masks, 1.6.22 masks if present). Done when the mask contract is quoted in the report.
2. Matte generator (model through the AI-SR manifest, or a classic chroma/luma fallback) producing a mask track. Done when a test on a synthetic subject checks the matte IoU against the reference above a stated threshold.
3. Edit the matte (feather, choke), preview and export parity, help page, screenshot inspected.

## Binding
planning/replan/1.8.10-common-rules.md, rules 5, 6, 7.

## Manager decisions
- The existing mask system is extended, not replaced.
