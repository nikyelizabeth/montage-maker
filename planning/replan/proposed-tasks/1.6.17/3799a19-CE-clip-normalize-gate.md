# Task

Status: proposed
Model: sonnet
Id: CE-clip-normalize
Release: 1.6.17
Lane: A
Size: medium
Depends: CE-audit-design
Owns: src/shared/montage (clipLoudness.ts new), src/main/render.ts (clip audio filter chain), src/renderer/src/components/ClipInspector.tsx, test/, docs/help
Must-not-touch: native/ (RT engine unchanged; this is the offline clip-audio path)
Tests: npm run typecheck; test/clipLoudness.test.ts (new); preview vs export audio compare; full npm test + build before last commit
Patent: none known
Common: COMMON.md

## Goal
Per-clip loudness normalize (to a chosen LUFS target, measured with the existing loudness code, written as a gain, non-destructive) and a one-click noise gate (threshold, attack, release, hold) in the clip inspector; offline parity: preview and export produce the same audio.

## Checkpoints
1. Audit existing loudness measurement/normalise code (EBU R128 in export?) and clip gain/eq chain order. Done when chain order is written.
2. Op `clip.normalize` (measure once, store gain + measured value, re-measure on trim) and gate params (optional field). Done when tests cover measurement determinism, trim re-measure, old project unchanged, preview == export null test.
3. Inspector UI + help + screenshots.
