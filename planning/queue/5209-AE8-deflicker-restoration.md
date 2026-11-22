# Task

Status: queued
Id: AE8-deflicker-restoration
Release: 1.8.10
Lane: A
Agents: claude
Model: sonnet
Size: medium
Owns: src/main/enhance/, src/shared/montage/ (derived clip flags only), test/restore*.test.ts (new), docs/help/
Must-not-touch: stable checkout/data, runner infrastructure, project file format
Tests: npm run typecheck; test/restore*.test.ts (new); full npm test and npm run build before the release's last commit
Depends: AI-SR-super-resolution-foundation
Output: validated commit SHA, test output, before/after screenshot

## Goal
Deflicker, temporal consistency and restoration (AE-8; advanced phase in DIRECTIVE section D4). Output is a derived clip; the original is kept.

## Numbered checkpoints
1. Audit existing colour and stabilisation (FFmpeg-based) code. Done when reused filters are listed.
2. Deflicker (temporal luminance smoothing with a window size control) and a restoration preset (denoise plus deflicker) as a derived clip. Done when a test on a synthetic flickering clip reduces the luminance variance below a set threshold and the original file is unchanged (hash equal).
3. Preview and export parity, help page, screenshot inspected.

## Binding
planning/replan/1.8.10-common-rules.md, rules 5 and 6.

## Manager decisions
- Classic filters first; a model-based restoration is optional through the AI-SR manifest.
