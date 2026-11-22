# Task

Status: queued
Model: sonnet
Id: DME-delivery
Release: 1.8.9
Lane: A
Size: large
Owns: src/main/audioRender.ts + src/shared/audioRender.ts + stemVariants.ts (additive), src/renderer/src/components/music/RenderMixDialog.tsx, test/, docs/help/, docs/CODEC-LICENSING.md only if a codec changes
Must-not-touch: stable checkout/data, runner scripts; no new renderer; no export default changes
Tests: npm run typecheck; audioRender/stem tests; preview-vs-export parity test; npm test; npm run build
Depends: DME-map
Output: validated SHA(s), planning/reports/DME-delivery.md

## Goal
Finish dialogue/music/effects stem delivery on the existing render jobs: common start/timecode, range, sample rate/layout/bit depth, documented tails and bus processing; a manifest pairing stems with cue sheets and source hashes. Journey: J4.

## Checkpoints
1. Audit what the render job already offers vs the missing list. Done when listed.
2. Add the gaps. Done when D/M/E stems of a fixture are sample-aligned, sum to the print master within a documented tolerance, tails documented, WAV bit depth/rate options tested; Mix export bytes unchanged for existing options.
3. Manifest (JSON) with hashes and cue-sheet links; cancel/disk-full leave no partial set; protected project never writes plaintext temp. Done when tests pass; help page + screenshot shipped.

Acceptance: planning/replan/POST-1.8.9-COMMON.md (binding). Commit: `1.8.9 audio post: DME-delivery ... (Claude)`.
