# Task

Status: queued
Id: FaceTracking-yunet
Release: 1.8.10
Lane: A
Agents: claude
Model: sonnet
Size: large
Owns: src/main/enhance/, src/shared/montage/ (face track data types), src/renderer/src/components/ (face track controls only), test/face*.test.ts (new), docs/DEPENDENCIES.md, docs/help/
Must-not-touch: stable checkout/data, runner infrastructure, the effect pipeline contract (attach as a parameter source only)
Tests: npm run typecheck; test/face*.test.ts (new); full npm test and npm run build before the release's last commit
Depends: AI-SR-super-resolution-foundation, PQ8-dependency-refresh
Output: validated commit SHA(s), test output, screenshot of face track overlay
Note: numbered 5209b so it sorts before AE9 (5210), which depends on it.

## Goal
Face tracking for effects (owner 2026-11-12 19:07 PT, licence-free items only): track faces with the approved YuNet pack (detection) plus own tracking to blur or pixelate, attach graphics, or drive auto-reframe. Per-face IDs and manual correction.

## Numbered checkpoints
1. Audit: the YuNet pack entry in the model manifest and licence inventory (AE-1..6). Done when the pack's licence is confirmed MIT-compatible and recorded in docs/DEPENDENCIES.md, or the task stops with "DEFERRED" for the owner.
2. Detection plus own tracker producing per-face tracks with IDs; manual relink and delete. Done when a test with a synthetic two-face clip keeps both IDs across a crossing within a stated tolerance.
3. Blur, pixelate and graphic-attach effects driven by the track; preview and export parity; face data stored encrypted in the project cache. Help page and screenshot.

## Binding
planning/replan/1.8.10-common-rules.md, rules 3, 5, 6, 7. Face data is protected: encrypted cache only, never the shared cache.

## Manager decisions
- Licence-free only (YuNet MIT). Any paid or restricted model goes to planning/roadmap/DEFERRED-FEATURES.md.
- Tracks are the input for 5210 (smart reframe), 5215 (face retouch) and 5220 (continuity).
