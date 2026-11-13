# Task

Status: queued
Model: sonnet
Id: VAR-export-presets
Release: 1.8.4
Lane: A
Size: medium
Depends: VAR-store-encrypted
Owns: src/shared/variations/exportPreset.ts, src/shared/exportGoals.ts (additive), src/main/jobs.ts (batch enqueue only), src/renderer/src/components/ExportNormal.tsx + ExportSetup.tsx (variation chip/selector only), test/variationsExport.test.ts
Must-not-touch: stable checkout/data, encoder defaults, ffmpeg build, docs/CODEC-LICENSING.md content
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/variationsExport.test.ts and the export-goal/estimate tests touched
Output: commit sha

## Goal
Variation-specific export presets and "Export all variations": each variation references an existing export goal/preset (YouTube 16:9, TikTok/Reels 9:16 at platform-suitable size/frame rate/loudness target, 1:1 teaser length cap, lyric video, clean) stored in the overlay; Normal/Advanced export dialog shows which variation is exported (estimate chip stays visible); batch exports every selected variation as separate queued jobs. No default codec/encoder change; OS-encoder default and public-safe profile rules stay as they are.

## Numbered checkpoints
1. Preset reference. Done when a variation resolves to an export request through existing exportGoals/exportFormats and an unknown/missing preset falls back to the master's with a visible notice (test).
2. Parity. Done when a parity test shows the resolver output used by export equals the preview resolver for 3 sample variations (frame/duration/crop agree).
3. Batch export. Done when "Export all" enqueues one job per variation with estimates, protected projects write only encrypted/approved outputs per existing export rules, cancel and lock work (test + one in-app check with 2 variations).
4. Commit. Done when targeted tests pass; help page section "Export variations" added.

## Manager decisions
No new preset system; exported files never overwrite without the existing confirm; output names include variation name.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: after tests pass commit on develop as "1.8.4 Variations: VAR-export-presets ... (Claude)"; update STATE before commit/stop.
