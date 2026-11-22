# Task

Status: queued
Id: face-retouch-video
Release: 1.8.10
Lane: A
Agents: claude
Model: sonnet
Size: medium
Owns: src/main/enhance/, src/shared/montage/, src/renderer/src/components/ (retouch controls only), test/retouch*.test.ts (new), docs/help/
Must-not-touch: stable checkout/data, runner infrastructure, face tracker internals (consume only)
Tests: npm run typecheck; test/retouch*.test.ts (new); full npm test and npm run build before the release's last commit
Depends: FaceTracking-yunet
Output: validated commit SHA, test output, before/after and mask-preview screenshots

## Goal
Face retouch for video (owner 2026-11-12 20:14 PT, licence-free only): gentle skin smoothing and blemish softening on tracked faces, with a strength control and a mask preview.

## Numbered checkpoints
1. Audit the face track API from 5209b. Done when the consumed fields are listed.
2. Skin smoothing (edge-preserving filter inside the face mask) with a strength control. Done when a test shows strength 0 leaves pixels unchanged and the mask excludes non-face pixels.
3. Mask preview, preview and export parity, help page, screenshots.

## Binding
planning/replan/1.8.10-common-rules.md, rules 5, 6, 9. Face data stays in the encrypted cache.

## Manager decisions
- Gentle default strength. No claims about medical or cosmetic results in the help text.
