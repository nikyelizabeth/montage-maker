# Task

Status: queued
Id: AE12-enhance-export-integration
Release: 1.8.10
Lane: A
Agents: claude
Model: sonnet
Size: medium
Owns: src/shared/export/ (estimate and enhance options), src/renderer/src/components/ (export dialog enhance options), test/export*.test.ts, test/enhance-estimate*.test.ts (new), docs/help/
Must-not-touch: stable checkout/data, runner infrastructure, export default settings (keep defaults; owner decision, DIRECTIVE section D4)
Tests: npm run typecheck; test/export*.test.ts; test/enhance-estimate*.test.ts (new); full npm test and npm run build before the release's last commit
Depends: AE7-AI-FI-frame-interpolation, AE8-deflicker-restoration, AE9-smart-reframe, AE10-background-removal-masks, AE11-voice-isolation-stems-dereverb
Output: validated commit SHA, test output, export dialog screenshot

## Goal
Enhancement in export (AE-12 QA plus DIRECTIVE D4 export choices and ADDENDUM AI enhance notes): "Enhance sources used in this export" (only referenced sources, reuse cached results) and "Enhance final output" (post-render upscale, interpolate, master). Coherent multi-part exports, sample previews, learned per-device time and disk estimates, memory safeguards. Estimates include every enhancement.

## Numbered checkpoints
1. Audit the existing estimator (A10) and export dialog. Done when the reused estimator path is named.
2. Two enhance options wired to the existing export pipeline; enhancement per source only for sources without a cached enhanced copy. Done when a test shows an unreferenced source is not enhanced and a cached source is not re-enhanced.
3. Estimate includes enhancement time and disk per type with learned rates; sample preview; help page and screenshot. Done when the estimate test passes and the export dialog shot is inspected.

## Binding
planning/replan/1.8.10-common-rules.md, rules 5, 6, 9.

## Manager decisions
- Default export settings do not change.
- The estimate stays visible in the export bar (owner 2026-11-08 14:53 PT).
