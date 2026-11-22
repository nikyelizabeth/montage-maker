# Task

Status: queued
Model: sonnet
Id: virtual-soundcheck
Release: 1.8.9
Lane: A
Size: medium
Owns: src/shared/music/ (soundcheck routing model), src/renderer/src/components/music/, test/, docs/help/
Must-not-touch: stable checkout/data, runner scripts; no new engine/process; no change to RT callback rules
Tests: npm run typecheck; soundcheck tests; npm test; npm run build; native tests only if native touched
Depends: spectral-ui
Output: validated SHA(s), planning/reports/virtual-soundcheck.md

## Goal
Owner round 5 (2026-11-12): virtual soundcheck - play recorded multitrack tracks back through the live input channels/mixer so a mix can be dialled in without the performers. Implemented as routing of existing track playback to the input-strip path using existing mixer, not a new engine. Journey: J4.

## Checkpoints
1. Audit input strips vs track playback routing. Done when the cheapest in-architecture design is recorded (decision + reason); needs-owner only for new engine/process.
2. Toggle per input: "live" vs "recorded track". Done when a fixture proves the mixer sees the recorded audio at the same sample position, arming for record is blocked while in soundcheck mode (no overwriting takes), state persists/unknown fields kept, switching never interrupts playback or drops plugins.
3. Help page + screenshot. Done when shipped.

Acceptance: planning/replan/POST-1.8.9-COMMON.md (binding). Commit: `1.8.9 audio post: virtual-soundcheck ... (Claude)`.
