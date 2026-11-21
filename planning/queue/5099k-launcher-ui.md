# Task: 1.8.7 slice B - grid, scenes and capture controls UI (M87-launcher-ui)

Status: queued
Model: haiku
Id: M87-launcher-ui
Release: 1.8.7
Lane: A
Size: small
Depends: M87-launcher-arrangement
Owns: src/renderer/src/components/ music panels, src/renderer/src/store/ music bindings, src/shared/music/, test/, docs/help/, docs/journeys/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts; npm test and npm run build once before the last commit
Output: commit sha(s), report with harness output, screenshot paths

Preservation: MS-2. Binding acceptance: planning/roadmap/drafts/1.8.7/508028-launcher-ui.md lines 16-37 and 00-overview.md lines 31-41 and docs/spec/ux-guidelines.md.

## Goal and acceptance
Ship grid, scene, quantize, follow, record and capture controls using shared gestures and an accessible table alternative. Done when a real harness run creates a song without video, launches, records and captures, saves and reopens it, and renders it; no placeholder slot claims recording success; docs, tutorial and screenshots ship.

Journey: J1 (MS-2); infrastructure preserves every passing journey.

## Numbered checkpoints
1. Audit the existing music panels and store bindings. Record the shared components and gestures to reuse and the table alternative. Done when recorded in the report.
2. Build the controls and table alternative on shared components and tokens. Done when typecheck and the music tests pass with output quoted.
3. Real harness run (1-2 checks): create, launch, record, capture, save, reopen. Docs/journey tutorial and real screenshots. Commit `1.8.7 music: M87-launcher-ui ... (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Keyboard path and table alternative are required; new strings through i18n.
- No placeholder slot may claim success; no mocked screenshots.
