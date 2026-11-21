# Task: 1.8.7 slice C - scoring timecode and video-sync display (M87-scoring-display)

Status: queued
Model: haiku
Id: M87-scoring-display
Release: 1.8.7
Lane: A
Size: small
Depends: M87-scoring-hitpoints
Owns: src/renderer/src/components/ music panels, src/renderer/src/store/ music bindings, src/shared/music/, test/, docs/help/, docs/journeys/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts plus the frame-convention fixture; npm test and npm run build once before the last commit
Output: commit sha(s), report with frame fixture output, screenshot paths

Preservation: MS-9, I04. Binding acceptance: planning/roadmap/drafts/1.8.7/508042-scoring-display.md lines 16-37 and 00-overview.md lines 31-41.

## Goal and acceptance
Show timecode, feet and frames, and a video-sync overview through the current Combined preview, canonical timing and approved colour transforms. Done when the documented film gauge and fps convention matches exact frame fixtures, including non-integer and drop-frame where applicable; unsupported modes are shown explicitly; and seek, latency and disconnect keep sync with the existing fallback. No colour or video engine rewrite.

Journey: J4 (MS-9); preserves every passing journey.

## Numbered checkpoints
1. Audit the existing Combined preview and the approved colour transforms. Record the convention used and the unsupported modes. Done when recorded.
2. Build the display on shared components with exact frame fixtures. Done when output is quoted.
3. Real harness check of seek and sync (1-2 checks), docs and screenshots. Commit `1.8.7 music: M87-scoring-display ... (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Reuse approved colour transforms only; no parallel colour pipeline.
- No mocked screenshots.
